import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { getTranslations } from "next-intl/server";

import { prisma } from "../db";
import { createLogger } from "../logger";
import { checkIpLimit, recordFailedIp, clearIp, getRequestIp } from "../ip-limiter";
import { AUTH } from "@/config/app";
import { serverEnv } from "@/lib/env";
import { sendEmail, generateVerificationEmailHtml, generateResetPasswordEmailHtml } from "../email";
import type { EmailTemplateTranslations } from "../email";
import { recordAuthEvent } from "@/modules/auth-event/auth-event-service";
import { AUTH_EVENT_ACTIONS } from "@/modules/auth-event/auth-event-actions";
import { resolveTrustedOrigins } from "@lernu/auth-tooling/sso-origins";

const log = createLogger("auth");

const { SIGNUP_MAX_PER_IP, SIGNUP_WINDOW_MS, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS } = AUTH;

// 限流仅在 production 生效：dev 的全部请求共享 127.0.0.1，开启必自我锁死。
const isProduction = serverEnv.NODE_ENV === "production";

async function getVerificationEmailTranslations(): Promise<EmailTemplateTranslations> {
  const t = await getTranslations("email.verification");
  return {
    subject: t("subject"),
    greeting: t("greeting"),
    body: t("body"),
    buttonText: t("buttonText"),
    footer: t("footer"),
  };
}

async function getResetPasswordEmailTranslations(): Promise<EmailTemplateTranslations> {
  const t = await getTranslations("email.resetPassword");
  return {
    subject: t("subject"),
    greeting: t("greeting"),
    body: t("body"),
    buttonText: t("buttonText"),
    footer: t("footer"),
  };
}

export const auth = betterAuth({
  // ─── SSO 三件套（跨子域 session 共享）────────────────────
  // secret 必须与每个消费者（learn-languages、learn-together）一致。
  // cookiePrefix 保持默认值 `better-auth`，使 session cookie
  // 名跨宿主一致。useSecureCookies 显式钉死为
  // NODE_ENV === "production"（根 AGENTS.md 的 SSO 强制要求），使 cookie
  // 名前缀在宿主 + 消费者两端于 dev（http → 无
  // __Secure- 前缀）和 prod（https → __Secure- 前缀）都完全一致。若让
  // better-auth 从 baseURL 的协议推导，dev/prod 的 scheme 不对称会用
  // __Secure- 前缀的不一致静默破坏各 app 间的 SSO。
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  advanced: {
    useSecureCookies: isProduction,
    crossSubDomainCookies: {
      enabled: true,
      domain: "lernu.cc",
    },
    // 优先从 Cloudflare 的 CF-Connecting-IP（由 tunnel 设置）解析客户端 IP，
    // 再回退到 X-Forwarded-For。供 better-auth 内置限流器以及
    // before/after 钩子里的 getRequestIp() 使用。
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
    },
  },
  trustedOrigins: resolveTrustedOrigins(),
  // 内置限流器，仅 production 生效（与自定义 ip-limiter.ts 的 signup/login
  // 上限纵深防御）。覆盖所有 auth 端点——自定义限流器只处理
  // /sign-up/email、/sign-in/email、/sign-in/username；这一个还保护
  // forgot-password、reset-password、email-verification 等。
  // customRules 进一步收紧凭据猜测面。
  rateLimit: {
    enabled: isProduction,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 10, max: 3 },
      "/sign-in/username": { window: 10, max: 3 },
      "/sign-up/email": { window: 60, max: 3 },
    },
  },

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  // Cookie 缓存：session 数据经 HMAC 签名并嵌入 session
  // cookie。getSession 校验签名无需访问 DB，maxAge 后再从 DB
  // 重新校验。这消除了全部 3 个 auth app 每次渲染 navbar 时的 DB 查询。
  // 登出传播不受影响——cookie 本身在登出时即被清除，不会过期残留。
  // 宿主与消费者必须设置一致（缓存的 cookie 由宿主签发）。
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60,
    },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      const translations = await getResetPasswordEmailTranslations();
      const result = await sendEmail({
        to: user.email,
        subject: translations.subject,
        html: generateResetPasswordEmailHtml(url, user.name || translations.greeting, translations),
      });
      if (!result.success) {
        log.error("Failed to send reset password email", { error: result.error });
        throw new APIError("INTERNAL_SERVER_ERROR", {
          message: "Failed to send email. Please try again later.",
        });
      }
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await recordAuthEvent({
        userId: user.id,
        action: AUTH_EVENT_ACTIONS.EMAIL_VERIFY_SEND,
        entityType: "user",
        entityId: user.id,
      });
      const translations = await getVerificationEmailTranslations();
      const result = await sendEmail({
        to: user.email,
        subject: translations.subject,
        html: generateVerificationEmailHtml(url, user.name || translations.greeting, translations),
      });
      if (!result.success) {
        log.error("Failed to send verification email", { error: result.error });
        throw new APIError("INTERNAL_SERVER_ERROR", {
          message: "Failed to send email. Please try again later.",
        });
      }
    },
  },

  plugins: [nextCookies(), username({ minUsernameLength: 3, maxUsernameLength: 30 })],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email" || ctx.path === "/update-user") {
        if (ctx.path === "/sign-up/email" && isProduction) {
          const ip = await getRequestIp();
          if (ip && !checkIpLimit(`signup:${ip}`, SIGNUP_MAX_PER_IP, SIGNUP_WINDOW_MS)) {
            throw new APIError("TOO_MANY_REQUESTS", {
              message: "Too many registrations from this IP. Please try again tomorrow.",
            });
          }
        }

        const body = ctx.body as { username?: string };
        if (!body.username || body.username.trim() === "") {
          throw new APIError("BAD_REQUEST", {
            message: "Username is required",
          });
        }
        if (!/^[a-zA-Z0-9_]+$/.test(body.username)) {
          throw new APIError("BAD_REQUEST", {
            message: "Username can only contain letters, numbers, and underscores",
          });
        }
      }

      if (ctx.path === "/sign-in/username" || ctx.path === "/sign-in/email") {
        if (isProduction) {
          const ip = await getRequestIp();
          if (ip && !checkIpLimit(`login:${ip}`, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS)) {
            throw new APIError("TOO_MANY_REQUESTS", {
              message: "Too many login attempts. Please try again in 15 minutes.",
            });
          }
        }

        const body = ctx.body as { username?: string; email?: string };
        const identifier = body.username || body.email;
        if (identifier) {
          const user = await prisma.user.findFirst({
            where: {
              OR: [{ username: identifier }, { email: identifier }],
            },
            select: { emailVerified: true, email: true },
          });

          if (user && !user.emailVerified) {
            // 不要在此处 recordFailedIp——after 中间件已记录
            // 任何 status>=400 的响应，此处再记会对 5 次失败
            // 上限重复计数每次未验证邮箱尝试（约 2.5 次尝试即锁定，而非 5 次）。
            await recordAuthEvent({
              userId: null,
              action: AUTH_EVENT_ACTIONS.LOGIN_FAILED,
              entityType: "user",
              metadata: { email: user.email, reason: "email_not_verified" },
            });
            throw new APIError("FORBIDDEN", {
              message: "Please verify your email address before signing in",
            });
          }
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (!isProduction) return;
      if (ctx.path === "/sign-in/username" || ctx.path === "/sign-in/email") {
        const ip = await getRequestIp();
        if (ip) {
          const returned = ctx.context.returned;
          const status = (returned as Response | undefined)?.status;
          if (status && status < 400) {
            clearIp(`login:${ip}`);
          } else {
            recordFailedIp(`login:${ip}`, LOGIN_WINDOW_MS);
          }
        }
      }
    }),
  },

  // ─── 审计：写入 AuthEvent 行（不是 lang 的 activity_logs）。
  // try/catch 位于 recordAuthEvent 内部——此处的 DB 失败绝不会
  // 破坏触发它的 auth 流程。
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await recordAuthEvent({
            userId: user.id,
            action: AUTH_EVENT_ACTIONS.SIGNUP,
            entityType: "user",
            entityId: user.id,
            metadata: { email: user.email },
          });
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          await recordAuthEvent({
            userId: session.userId,
            action: AUTH_EVENT_ACTIONS.LOGIN,
            entityType: "session",
            entityId: session.id,
            ip: session.ipAddress ?? null,
            userAgent: session.userAgent ?? null,
          });
        },
      },
    },
  },
});
