import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { resolveTrustedOrigins } from "./sso-origins";

/**
 * 创建轻量 better-auth 消费者实例的选项。
 *
 * 消费者从不持有 auth 生命周期（注册、邮箱验证、hooks、
 * 审计）——这些都位于 learn-everything SSO 宿主上。消费者实例的存在
 * 仅仅是为了用相同的 DB + secret 校验跨子域 session cookie。
 */
export interface CreateConsumerAuthOptions {
  /**
   * 消费者的 PrismaClient 实例（来自其各自的 `generated/prisma`）。
   * 经 `Parameters<typeof prismaAdapter>[0]` 声明类型，以避免跨包
   * PrismaClient 类型耦合——各 app 的生成 client 结构不同但与 adapter 兼容。
   */
  prisma: Parameters<typeof prismaAdapter>[0];
  /** BETTER_AUTH_SECRET——必须与宿主及所有消费者保持一致。 */
  secret: string;
  /** 消费者自己的 base URL（BETTER_AUTH_URL，如 https://lang.lernu.cc）。 */
  baseURL?: string;
  /** NODE_ENV——决定 useSecureCookies + dev trustedOrigins。 */
  nodeEnv: string;
}

/**
 * 创建一个内置 SSO 配置的轻量 better-auth 消费者实例。
 *
 * 本工厂用于防止漂移：共享配置（useSecureCookies、
 * crossSubDomainCookies、trustedOrigins、session.cookieCache、plugins）位于
 * 此处，而非各消费者中。消费者在结构上无法在 cookie 域名、secure-cookie
 * 前缀或 trusted origins 上产生分歧——这些值不在消费者代码中。
 *
 * `username()` 插件按 AGENTS.md 的要求保留（"让 session 形状
 * 与宿主一致"）。消费者从不触发其 `databaseHooks.user.create.before`
 * （仅在创建 user 时触发，而创建只在宿主进行），但该插件确保
 * `auth.api.getSession()` 返回的 user 对象形状与宿主一致。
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
