/**
 * Serviço de envio de email para verificação de conta e recuperação de senha.
 * Usa o serviço de LLM/Forge da plataforma para envio via API ou nodemailer como fallback.
 */

import { ENV } from "./_core/env";

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Envia um email usando a API do Forge (built-in) ou nodemailer.
 */
export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  const { to, subject, html, text } = options;

  // Tentar via API do Forge (built-in da plataforma)
  const forgeApiUrl = ENV.forgeApiUrl;
  const forgeApiKey = ENV.forgeApiKey;

  if (forgeApiUrl && forgeApiKey) {
    try {
      const response = await fetch(`${forgeApiUrl.replace(/\/$/, "")}/v1/email/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${forgeApiKey}`,
        },
        body: JSON.stringify({ to, subject, html, text }),
      });

      if (response.ok) {
        console.log(`[Email] Sent to ${to} via Forge API`);
        return true;
      }
      console.warn(`[Email] Forge API failed: ${response.status} ${response.statusText}`);
    } catch (err) {
      console.warn("[Email] Forge API error:", err);
    }
  }

  // Fallback: usar nodemailer com SMTP se configurado
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: parseInt(process.env.SMTP_PORT || "587"),
        secure: process.env.SMTP_SECURE === "true",
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: `"Dias Trabalhados" <${smtpUser}>`,
        to,
        subject,
        html,
        text,
      });

      console.log(`[Email] Sent to ${to} via SMTP`);
      return true;
    } catch (err) {
      console.error("[Email] SMTP error:", err);
    }
  }

  // Se nenhum serviço disponível, logar o código no console (modo desenvolvimento)
  console.log(`[Email DEV] Para: ${to} | Assunto: ${subject} | Conteúdo: ${text}`);
  return false;
}

/**
 * Envia email com código de verificação de cadastro.
 */
export async function sendVerificationEmail(to: string, code: string): Promise<boolean> {
  const subject = "Código de verificação - Dias Trabalhados";
  const text = `Seu código de verificação é: ${code}\n\nEste código expira em 15 minutos.\n\nSe você não solicitou este código, ignore este email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #1a1a2e; color: #fff; border-radius: 12px; padding: 32px;">
      <h1 style="color: #4CAF50; font-size: 24px; margin-bottom: 8px;">✅ Verificação de Email</h1>
      <p style="color: #ccc; margin-bottom: 24px;">Use o código abaixo para verificar sua conta no <strong>Dias Trabalhados</strong>:</p>
      <div style="background: #2d2d44; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 40px; font-weight: bold; letter-spacing: 12px; color: #4CAF50;">${code}</span>
      </div>
      <p style="color: #999; font-size: 13px;">⏱️ Este código expira em <strong>15 minutos</strong>.</p>
      <p style="color: #999; font-size: 13px;">Se você não criou uma conta, ignore este email.</p>
    </div>
  `;
  return sendEmail({ to, subject, html, text });
}

/**
 * Envia email com código de recuperação de senha.
 */
export async function sendPasswordResetEmail(to: string, code: string): Promise<boolean> {
  const subject = "Recuperação de senha - Dias Trabalhados";
  const text = `Seu código para redefinir a senha é: ${code}\n\nEste código expira em 15 minutos.\n\nSe você não solicitou isso, ignore este email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #1a1a2e; color: #fff; border-radius: 12px; padding: 32px;">
      <h1 style="color: #F59E0B; font-size: 24px; margin-bottom: 8px;">🔐 Recuperação de Senha</h1>
      <p style="color: #ccc; margin-bottom: 24px;">Use o código abaixo para redefinir sua senha no <strong>Dias Trabalhados</strong>:</p>
      <div style="background: #2d2d44; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 40px; font-weight: bold; letter-spacing: 12px; color: #F59E0B;">${code}</span>
      </div>
      <p style="color: #999; font-size: 13px;">⏱️ Este código expira em <strong>15 minutos</strong>.</p>
      <p style="color: #999; font-size: 13px;">Se você não solicitou isso, ignore este email.</p>
    </div>
  `;
  return sendEmail({ to, subject, html, text });
}
