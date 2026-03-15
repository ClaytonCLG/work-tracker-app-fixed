import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.

import { and, gte, lte, desc } from "drizzle-orm";
import {
  workDays, InsertWorkDay, WorkDay,
  advances, InsertAdvance, Advance,
  userSettings, InsertUserSettings, UserSettings,
} from "../drizzle/schema";

// ─── Work Days ────────────────────────────────────────────────────────────────

export async function getWorkDaysByMonth(userId: number, year: number, month: number): Promise<WorkDay[]> {
  const db = await getDb();
  if (!db) return [];
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-31`;
  return db
    .select()
    .from(workDays)
    .where(and(eq(workDays.userId, userId), gte(workDays.workDate, startDate), lte(workDays.workDate, endDate)))
    .orderBy(workDays.workDate);
}

export async function getAllWorkDays(userId: number): Promise<WorkDay[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(workDays).where(eq(workDays.userId, userId)).orderBy(desc(workDays.workDate));
}

export async function getWorkDayByDate(userId: number, workDate: string): Promise<WorkDay | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select()
    .from(workDays)
    .where(and(eq(workDays.userId, userId), eq(workDays.workDate, workDate)))
    .limit(1);
  return result[0] ?? null;
}

export async function createWorkDay(data: InsertWorkDay): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(workDays).values(data);
  return result[0].insertId;
}

export async function updateWorkDay(id: number, userId: number, data: Partial<InsertWorkDay>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(workDays).set(data).where(and(eq(workDays.id, id), eq(workDays.userId, userId)));
}

export async function deleteWorkDay(id: number, userId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(workDays).where(and(eq(workDays.id, id), eq(workDays.userId, userId)));
}

export async function markWorkDaysReceived(ids: number[], userId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  for (const id of ids) {
    await db
      .update(workDays)
      .set({ status: "received", receivedAt: new Date() })
      .where(and(eq(workDays.id, id), eq(workDays.userId, userId)));
  }
}

export async function markWorkDaysPending(ids: number[], userId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  for (const id of ids) {
    await db
      .update(workDays)
      .set({ status: "pending", receivedAt: null })
      .where(and(eq(workDays.id, id), eq(workDays.userId, userId)));
  }
}

// ─── Advances ─────────────────────────────────────────────────────────────────

export async function getAdvancesByMonth(userId: number, year: number, month: number): Promise<Advance[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(advances)
    .where(and(eq(advances.userId, userId), eq(advances.year, year), eq(advances.month, month)))
    .orderBy(desc(advances.createdAt));
}

export async function getAllAdvances(userId: number): Promise<Advance[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(advances).where(eq(advances.userId, userId)).orderBy(desc(advances.createdAt));
}

export async function createAdvance(data: InsertAdvance): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(advances).values(data);
  return result[0].insertId;
}

export async function deleteAdvance(id: number, userId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(advances).where(and(eq(advances.id, id), eq(advances.userId, userId)));
}

// ─── User Settings ────────────────────────────────────────────────────────────

export async function getUserSettings(userId: number): Promise<UserSettings | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return result[0] ?? null;
}

export async function upsertUserSettings(userId: number, data: Partial<InsertUserSettings>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await getUserSettings(userId);
  if (existing) {
    await db.update(userSettings).set(data).where(eq(userSettings.userId, userId));
  } else {
    await db.insert(userSettings).values({ userId, ...data } as InsertUserSettings);
  }
}

// ─── Auth Própria ─────────────────────────────────────────────────────────────

import { emailVerifications, EmailVerification } from "../drizzle/schema";
import * as bcrypt from "bcryptjs";

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0] ?? undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0] ?? undefined;
}

export async function createUserWithEmail(email: string, passwordHash: string, name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // openId único baseado no email para compatibilidade com o sistema
  const openId = `email:${email}`;
  const result = await db.insert(users).values({
    openId,
    email,
    name,
    passwordHash,
    emailVerified: false,
    loginMethod: "email",
    lastSignedIn: new Date(),
  });
  return result[0].insertId as number;
}

export async function setEmailVerified(email: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ emailVerified: true }).where(eq(users.email, email));
}

export async function updateUserPassword(userId: number, passwordHash: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

export async function updateLastSignedIn(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, userId));
}

// ─── Email Verification Codes ─────────────────────────────────────────────────

export async function createEmailVerificationCode(
  email: string,
  type: "register" | "reset_password"
): Promise<string> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Gerar código de 6 dígitos
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos
  // Invalidar códigos anteriores do mesmo email/tipo
  await db
    .update(emailVerifications)
    .set({ usedAt: new Date() })
    .where(and(eq(emailVerifications.email, email), eq(emailVerifications.type, type)));
  // Inserir novo código
  await db.insert(emailVerifications).values({ email, code, type, expiresAt });
  return code;
}

export async function verifyEmailCode(
  email: string,
  code: string,
  type: "register" | "reset_password"
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select()
    .from(emailVerifications)
    .where(
      and(
        eq(emailVerifications.email, email),
        eq(emailVerifications.code, code),
        eq(emailVerifications.type, type)
      )
    )
    .limit(1);
  const record = result[0];
  if (!record) return false;
  if (record.usedAt) return false; // já usado
  if (new Date() > record.expiresAt) return false; // expirado
  // Marcar como usado
  await db.update(emailVerifications).set({ usedAt: new Date() }).where(eq(emailVerifications.id, record.id));
  return true;
}

export async function updateUserName(userId: number, name: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ name }).where(eq(users.id, userId));
}

export async function updateUserPhoto(userId: number, photoBase64: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Salvar a foto nas configurações do usuário
  await upsertUserSettings(userId, { profilePhoto: photoBase64 });
}
