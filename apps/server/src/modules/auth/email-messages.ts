import { normalizeLocale, type Locale } from "./locale";

export interface EmailTemplateTranslations {
  subject: string;
  greeting: string;
  body: string;
  buttonText: string;
  footer: string;
}

export interface EmailMessages {
  verification: EmailTemplateTranslations;
  resetPassword: EmailTemplateTranslations;
}

const EMAIL_MESSAGES: Record<Locale, EmailMessages> = {
  "en-US": {
    verification: {
      subject: "Verify your email - Learn Everything",
      greeting: "Hello",
      body: "Please verify your email address by clicking the button below:",
      buttonText: "Verify Email",
      footer: "If you didn't create an account, you can ignore this email.",
    },
    resetPassword: {
      subject: "Reset your password - Learn Everything",
      greeting: "Hello",
      body: "Click the button below to reset your password:",
      buttonText: "Reset Password",
      footer:
        "If you didn't request a password reset, you can ignore this email.",
    },
  },
  "zh-CN": {
    verification: {
      subject: "验证您的邮箱 - 学一切",
      greeting: "您好",
      body: "请点击下方按钮验证您的邮箱地址：",
      buttonText: "验证邮箱",
      footer: "如果您没有注册此账户，请忽略此邮件。",
    },
    resetPassword: {
      subject: "重置您的密码 - 学一切",
      greeting: "您好",
      body: "请点击下方按钮设置新密码：",
      buttonText: "重置密码",
      footer: "如果您没有请求重置密码，请忽略此邮件，您的密码不会被更改。",
    },
  },
};

export function getEmailMessages(
  locale: string | null | undefined,
): EmailMessages {
  return EMAIL_MESSAGES[normalizeLocale(locale)];
}
