import { describe, it, expect } from "vitest";
import nodemailer from "nodemailer";

describe("SMTP Gmail credentials", () => {
  it("should connect to Gmail SMTP with provided credentials", async () => {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || "587");
    const secure = process.env.SMTP_SECURE === "true";
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    expect(host).toBe("smtp.gmail.com");
    expect(user).toBeTruthy();
    expect(pass).toBeTruthy();

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    // Verifica se as credenciais são válidas
    await expect(transporter.verify()).resolves.toBe(true);
  }, 15000);
});
