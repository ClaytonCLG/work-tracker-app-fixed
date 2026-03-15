import { boolean, decimal, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  emailVerified: boolean("emailVerified").default(false).notNull(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Códigos de verificação de email
export const emailVerifications = mysqlTable("email_verifications", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  code: varchar("code", { length: 6 }).notNull(),
  type: mysqlEnum("type", ["register", "reset_password"]).default("register").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EmailVerification = typeof emailVerifications.$inferSelect;
export type InsertEmailVerification = typeof emailVerifications.$inferInsert;

// Dias trabalhados
export const workDays = mysqlTable("work_days", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  workDate: varchar("workDate", { length: 10 }).notNull(), // YYYY-MM-DD
  value: decimal("value", { precision: 10, scale: 2 }).notNull().default("0"),
  description: text("description"),
  status: mysqlEnum("status", ["pending", "received"]).default("pending").notNull(),
  receivedAt: timestamp("receivedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WorkDay = typeof workDays.$inferSelect;
export type InsertWorkDay = typeof workDays.$inferInsert;

// Adiantamentos
export const advances = mysqlTable("advances", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  month: int("month").notNull(),   // 1-12
  year: int("year").notNull(),
  value: decimal("value", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Advance = typeof advances.$inferSelect;
export type InsertAdvance = typeof advances.$inferInsert;

// Configurações do usuário
export const userSettings = mysqlTable("user_settings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  notificationEnabled: boolean("notificationEnabled").default(false).notNull(),
  notificationHour: int("notificationHour").default(20).notNull(),   // hora (0-23)
  notificationMinute: int("notificationMinute").default(0).notNull(),
  theme: mysqlEnum("theme", ["dark", "light", "system"]).default("dark").notNull(),
  // Valor padrão por dia de trabalho
  defaultDayValue: decimal("defaultDayValue", { precision: 10, scale: 2 }).default("100"),
  // Valores sugeridos personalizados (JSON array de números)
  presetValues: text("presetValues").default("[60,100,120,150,200]"),
  // Dados do patrão
  bossName: text("bossName"),
  bossEmail: varchar("bossEmail", { length: 320 }),
  // Foto de perfil (URL ou base64)
  profilePhoto: text("profilePhoto"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = typeof userSettings.$inferInsert;
