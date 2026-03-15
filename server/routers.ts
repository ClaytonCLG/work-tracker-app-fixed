import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import * as bcrypt from "bcryptjs";
import { sdk } from "./_core/sdk";
import { sendVerificationEmail, sendPasswordResetEmail } from "./email"

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),

    // ─── Cadastro com email + senha + verificação por email ────────────────────
    register: publicProcedure
      .input(z.object({
        email: z.string().email("Email inválido"),
        password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
        name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
      }))
      .mutation(async ({ input }) => {
        const { email, password, name } = input;
        const existing = await db.getUserByEmail(email);
        if (existing && existing.emailVerified) {
          throw new Error("Este email já está cadastrado.");
        }
        const passwordHash = await bcrypt.hash(password, 10);
        if (!existing) {
          await db.createUserWithEmail(email, passwordHash, name);
        } else {
          // Reenviar código para conta não verificada
          const user = await db.getUserByEmail(email);
          if (user) await db.updateUserPassword(user.id, passwordHash);
        }
        const code = await db.createEmailVerificationCode(email, "register");
        await sendVerificationEmail(email, code);
        return { success: true, message: "Código de verificação enviado para seu email." };
      }),

    // ─── Verificar código de email ───────────────────────────────────────
    verifyEmail: publicProcedure
      .input(z.object({ email: z.string().email(), code: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const { email, code } = input;
        const valid = await db.verifyEmailCode(email, code, "register");
        if (!valid) {
          throw new Error("Código inválido ou expirado. Tente novamente.");
        }
        await db.setEmailVerified(email);
        const user = await db.getUserByEmail(email);
        if (!user) throw new Error("Usuário não encontrado.");
        await db.updateLastSignedIn(user.id);
        const sessionToken = await sdk.createSessionToken(user.openId, { name: user.name || "" });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, cookieOptions);
        return { success: true, token: sessionToken, user: { id: user.id, email: user.email, name: user.name } };
      }),

    // ─── Login com email + senha ──────────────────────────────────────────────
    login: publicProcedure
      .input(z.object({
        email: z.string().email("Email inválido"),
        password: z.string().min(1, "Senha obrigatória"),
      }))
      .mutation(async ({ ctx, input }) => {
        const { email, password } = input;
        const user = await db.getUserByEmail(email);
        if (!user || !user.passwordHash) {
          throw new Error("Email ou senha incorretos.");
        }
        if (!user.emailVerified) {
          throw new Error("Email não verificado. Verifique seu email antes de fazer login.");
        }
        const passwordMatch = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatch) {
          throw new Error("Email ou senha incorretos.");
        }
        await db.updateLastSignedIn(user.id);
        const sessionToken = await sdk.createSessionToken(user.openId, { name: user.name || "" });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, cookieOptions);
        return { success: true, token: sessionToken, user: { id: user.id, email: user.email, name: user.name } };
      }),

    // ─── Esqueci minha senha (envia código por email) ──────────────────────────
    forgotPassword: publicProcedure
      .input(z.object({ email: z.string().email("Email inválido") }))
      .mutation(async ({ input }) => {
        const { email } = input;
        const user = await db.getUserByEmail(email);
        if (!user) {
          throw new Error("Email não encontrado. Verifique o email digitado.");
        }
        const code = await db.createEmailVerificationCode(email, "reset_password");
        await sendPasswordResetEmail(email, code);
        return { success: true, message: "Código de redefinição enviado para seu email." };
      }),

    // ─── Redefinir senha ──────────────────────────────────────────────────────
    resetPassword: publicProcedure
      .input(z.object({
        email: z.string().email(),
        code: z.string().length(6),
        newPassword: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
      }))
      .mutation(async ({ input }) => {
        const { email, code, newPassword } = input;
        const valid = await db.verifyEmailCode(email, code, "reset_password");
        if (!valid) {
          throw new Error("Código inválido ou expirado.");
        }
        const user = await db.getUserByEmail(email);
        if (!user) throw new Error("Usuário não encontrado");
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await db.updateUserPassword(user.id, passwordHash);
        return { success: true, message: "Senha redefinida com sucesso!" };
      }),
  }),

  workDays: router({
    byMonth: protectedProcedure
      .input(z.object({ year: z.number(), month: z.number().min(1).max(12) }))
      .query(({ ctx, input }) => db.getWorkDaysByMonth(ctx.user.id, input.year, input.month)),

    all: protectedProcedure.query(({ ctx }) => db.getAllWorkDays(ctx.user.id)),

    create: protectedProcedure
      .input(z.object({
        workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        value: z.string(),
        description: z.string().optional(),
      }))
      .mutation(({ ctx, input }) =>
        db.createWorkDay({ userId: ctx.user.id, ...input, description: input.description ?? null })
      ),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        value: z.string().optional(),
        description: z.string().nullable().optional(),
        status: z.enum(["pending", "received"]).optional(),
      }))
      .mutation(({ ctx, input }) => {
        const { id, ...data } = input;
        return db.updateWorkDay(id, ctx.user.id, data);
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) => db.deleteWorkDay(input.id, ctx.user.id)),

    markReceived: protectedProcedure
      .input(z.object({ ids: z.array(z.number()) }))
      .mutation(({ ctx, input }) => db.markWorkDaysReceived(input.ids, ctx.user.id)),

    markPending: protectedProcedure
      .input(z.object({ ids: z.array(z.number()) }))
      .mutation(({ ctx, input }) => db.markWorkDaysPending(input.ids, ctx.user.id)),
  }),

  advances: router({
    byMonth: protectedProcedure
      .input(z.object({ year: z.number(), month: z.number().min(1).max(12) }))
      .query(({ ctx, input }) => db.getAdvancesByMonth(ctx.user.id, input.year, input.month)),

    all: protectedProcedure.query(({ ctx }) => db.getAllAdvances(ctx.user.id)),

    create: protectedProcedure
      .input(z.object({
        month: z.number().min(1).max(12),
        year: z.number(),
        value: z.string(),
        description: z.string().optional(),
      }))
      .mutation(({ ctx, input }) =>
        db.createAdvance({ userId: ctx.user.id, ...input, description: input.description ?? null })
      ),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ ctx, input }) => db.deleteAdvance(input.id, ctx.user.id)),
  }),

  settings: router({
    get: protectedProcedure.query(({ ctx }) => db.getUserSettings(ctx.user.id)),

    update: protectedProcedure
      .input(z.object({
        notificationEnabled: z.boolean().optional(),
        notificationHour: z.number().min(0).max(23).optional(),
        notificationMinute: z.number().min(0).max(59).optional(),
        theme: z.enum(["dark", "light", "system"]).optional(),
        defaultDayValue: z.string().optional(),
        presetValues: z.string().optional(),
        bossName: z.string().nullable().optional(),
        bossEmail: z.string().nullable().optional(),
        profilePhoto: z.string().nullable().optional(),
      }))
      .mutation(({ ctx, input }) => db.upsertUserSettings(ctx.user.id, input)),
  }),

  profile: router({
    updateName: protectedProcedure
      .input(z.object({ name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres") }))
      .mutation(({ ctx, input }) => db.updateUserName(ctx.user.id, input.name)),

    updatePhoto: protectedProcedure
      .input(z.object({ photoBase64: z.string() }))
      .mutation(({ ctx, input }) => db.updateUserPhoto(ctx.user.id, input.photoBase64)),
  }),
});

export type AppRouter = typeof appRouter;
