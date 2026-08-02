import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { resolveTrustedOrigins } from "./sso-origins";

/**
 * Options for creating a thin better-auth consumer instance.
 *
 * Consumers never own the auth lifecycle (signup, email verification, hooks,
 * audit) — that all lives on the learn-everything SSO host. The consumer
 * instance exists solely to validate the cross-subdomain session cookie
 * against the same DB + secret.
 */
export interface CreateConsumerAuthOptions {
  /**
   * Consumer's PrismaClient instance (from its own `generated/prisma`).
   * Typed via `Parameters<typeof prismaAdapter>[0]` to avoid cross-package
   * PrismaClient type coupling — each app's generated client is structurally
   * different but adapter-compatible.
   */
  prisma: Parameters<typeof prismaAdapter>[0];
  /** BETTER_AUTH_SECRET — MUST be identical across host + all consumers. */
  secret: string;
  /** Consumer's own base URL (BETTER_AUTH_URL, e.g. https://lang.lernu.cc). */
  baseURL?: string;
  /** NODE_ENV — determines useSecureCookies + dev trustedOrigins. */
  nodeEnv: string;
}

/**
 * Create a thin better-auth consumer instance with the SSO config baked in.
 *
 * This factory prevents drift: the shared config (useSecureCookies,
 * crossSubDomainCookies, trustedOrigins, session.cookieCache, plugins) lives
 * here, not in each consumer. A consumer structurally CANNOT diverge on
 * cookie domain, secure-cookie prefix, or trusted origins — those values are
 * not in consumer code.
 *
 * The `username()` plugin is retained per AGENTS.md mandate ("让 session 形状
 * 与宿主一致"). Consumer never triggers its `databaseHooks.user.create.before`
 * (only fires on user creation, which is host-only), but the plugin ensures
 * `auth.api.getSession()` returns a user object whose shape matches the host.
 */
export function createConsumerAuth(opts: CreateConsumerAuthOptions) {
  return betterAuth({
    secret: opts.secret,
    baseURL: opts.baseURL,
    advanced: {
      useSecureCookies: opts.nodeEnv === "production",
      crossSubDomainCookies: {
        enabled: true,
        domain: "lernu.cc",
      },
    },
    trustedOrigins: resolveTrustedOrigins(),
    database: prismaAdapter(opts.prisma, {
      provider: "postgresql",
    }),
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 60,
      },
    },
    plugins: [nextCookies(), username()],
  });
}
