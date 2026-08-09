import nodemailer from "nodemailer";
import { createLogger } from "@/lib/logger";
import { serverEnv } from "@/lib/env";

const log = createLogger("smtp");

// 模块级单例：首次使用时懒加载。env 是静态的（启动时从
// serverEnv 读取，而非从 DB 读取），因此无需类似 learn-languages 的
// clearSmtpTransporter 那样的缓存失效钩子——按设计，
// 更改 SMTP 凭证需要重新部署。
let _transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!_transporter) {
    log.info("Initializing SMTP transporter", { host: serverEnv.SMTP_HOST });
    _transporter = nodemailer.createTransport({
      host: serverEnv.SMTP_HOST,
      port: serverEnv.SMTP_PORT,
      secure: serverEnv.SMTP_SECURE,
      auth: {
        user: serverEnv.SMTP_USER,
        pass: serverEnv.SMTP_PASS,
      },
    });
  }
  return _transporter;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({ to, subject, html, text }: SendEmailOptions) {
  try {
    const info = await getTransporter().sendMail({
      from: serverEnv.SMTP_FROM,
      to,
      subject,
      html,
      text,
    });
    log.info("Email sent", { to, subject, messageId: info.messageId });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    log.error("Failed to send email", { to, subject, error });
    return { success: false, error };
  }
}
