import nodemailer from "nodemailer";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import { detectLocale, LOCALE_COOKIE, type Locale } from "./locale";
import {
  getEmailMessages,
  type EmailTemplateTranslations,
} from "./email-messages";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function validateUrl(url: string): string {
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Invalid URL: must start with http:// or https://");
  }
  return url;
}

function renderEmailHtml(
  userName: string,
  url: string,
  translations: EmailTemplateTranslations,
): string {
  const safeSubject = escapeHtml(translations.subject);
  const safeUserName = escapeHtml(userName);
  const safeUrl = escapeHtml(validateUrl(url));
  const safeGreeting = escapeHtml(translations.greeting);
  const safeBody = escapeHtml(translations.body);
  const safeButtonText = escapeHtml(translations.buttonText);
  const safeFooter = escapeHtml(translations.footer);
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 6px; }
        .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>${safeSubject}</h1>
        <p>${safeGreeting}, ${safeUserName}!</p>
        <p>${safeBody}</p>
        <p><a href="${safeUrl}" class="button">${safeButtonText}</a></p>
        <p style="word-break: break-all; color: #666;">${safeUrl}</p>
        <div class="footer"><p>${safeFooter}</p></div>
      </div>
    </body>
    </html>
  `;
}

function readCookie(headers: Headers, name: string): string | null {
  const cookie = headers.get("cookie");
  if (!cookie) return null;
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function resolveRequestLocale(request: Request | undefined): Locale {
  if (!request) return detectLocale(null, null);
  const headers = request.headers;
  return detectLocale(
    headers.get("accept-language"),
    readCookie(headers, LOCALE_COOKIE),
  );
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface EmailService {
  send(
    options: SendEmailOptions,
  ): Promise<{ success: boolean; messageId?: string; error?: unknown }>;
  verification(
    user: { name: string; email: string },
    url: string,
    request?: Request,
  ): Promise<void>;
  resetPassword(
    user: { name: string; email: string },
    url: string,
    request?: Request,
  ): Promise<void>;
}

export function createEmailService(
  env: ServerEnv,
  logger: Logger,
): EmailService {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  async function send(options: SendEmailOptions) {
    try {
      const info = await transporter.sendMail({
        from: env.SMTP_FROM,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });
      logger.info("email sent", {
        to: options.to,
        subject: options.subject,
        messageId: info.messageId,
      });
      return { success: true, messageId: info.messageId };
    } catch (error) {
      logger.error("failed to send email", {
        to: options.to,
        subject: options.subject,
        error,
      });
      return { success: false, error };
    }
  }

  async function deliver(
    template: "verification" | "resetPassword",
    user: { name: string; email: string },
    url: string,
    request?: Request,
  ): Promise<void> {
    const messages = getEmailMessages(resolveRequestLocale(request))[template];
    const result = await send({
      to: user.email,
      subject: messages.subject,
      html: renderEmailHtml(user.name || messages.greeting, url, messages),
    });
    if (!result.success) {
      throw new Error(`Failed to send ${template} email`);
    }
  }

  return {
    send,
    verification: (user, url, request) =>
      deliver("verification", user, url, request),
    resetPassword: (user, url, request) =>
      deliver("resetPassword", user, url, request),
  };
}
