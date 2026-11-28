import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { username } from "better-auth/plugins";
import { createAuthMiddleware, APIError } from "better-auth/api";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import { AUTH } from "./config";
import { getAuthPrisma } from "./db";
import { createEmailService } from "./email";
import { recordAuthEvent, AUTH_EVENT_ACTIONS } from "./events";
import {
  checkIpLimit,
  recordFailedIp,
  clearIp,
  getRequestIp,
} from "./ip-limiter";
import { resolveTrustedOrigins } from "./sso-origins";

export interface AuthDeps {
  env: ServerEnv;
  logger: Logger;
}

export function createAuth({ env, logger }: AuthDeps) {
  const prisma = getAuthPrisma(env);
  const email = createEmailService(env, logger);
  const isProduction = env.NODE_ENV === "production";
  const {
    SIGNUP_MAX_PER_IP,
    SIGNUP_WINDOW_MS,
    LOGIN_MAX_FAILS,
    LOGIN_WINDOW_MS,
  } = AUTH;

  const auth = betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      useSecureCookies: isProduction,
      crossSubDomainCookies: {
        enabled: true,
        domain: "lernu.cc",
      },
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
    },
    trustedOrigins: resolveTrustedOrigins(env.NODE_ENV),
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

    database: prismaAdapter(prisma, { provider: "postgresql" }),

    session: {
      cookieCache: {
        enabled: true,
        maxAge: 60,
      },
    },

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }, request) => {
        await email.resetPassword(user, url, request);
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }, request) => {
        await recordAuthEvent(prisma, {
          userId: user.id,
          action: AUTH_EVENT_ACTIONS.EMAIL_VERIFY_SEND,
          entityType: "user",
          entityId: user.id,
        });
        await email.verification(user, url, request);
      },
    },

    plugins: [username({ minUsernameLength: 3, maxUsernameLength: 30 })],

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email" || ctx.path === "/update-user") {
          if (ctx.path === "/sign-up/email" && isProduction) {
            const ip = getRequestIp();
            if (
              ip &&
              !checkIpLimit(`signup:${ip}`, SIGNUP_MAX_PER_IP, SIGNUP_WINDOW_MS)
            ) {
              throw new APIError("TOO_MANY_REQUESTS", {
                message:
                  "Too many registrations from this IP. Please try again tomorrow.",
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
              message:
                "Username can only contain letters, numbers, and underscores",
            });
          }
        }

        if (ctx.path === "/sign-in/username" || ctx.path === "/sign-in/email") {
          if (isProduction) {
            const ip = getRequestIp();
            if (
              ip &&
              !checkIpLimit(`login:${ip}`, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS)
            ) {
              throw new APIError("TOO_MANY_REQUESTS", {
                message:
                  "Too many login attempts. Please try again in 15 minutes.",
              });
            }
          }

          const body = ctx.body as { username?: string; email?: string };
          const identifier = body.username || body.email;
          if (identifier) {
            const user = await prisma.user.findFirst({
              where: { OR: [{ username: identifier }, { email: identifier }] },
              select: { emailVerified: true, email: true },
            });

            if (user && !user.emailVerified) {
              await recordAuthEvent(prisma, {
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
          const ip = getRequestIp();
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

    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await recordAuthEvent(prisma, {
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
            await recordAuthEvent(prisma, {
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

  return { auth, prisma };
}

export type AuthInstance = ReturnType<typeof createAuth>["auth"];
