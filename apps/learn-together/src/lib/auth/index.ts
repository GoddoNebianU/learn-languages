import { identityPrisma } from "../db";
import { serverEnv } from "../env";
import { createConsumerAuth } from "@lernu/auth-tooling/create-consumer-auth";

// 经共享工厂创建的轻量消费者实例。
// SSO 配置焊在工厂里 —— 见 packages/auth-tooling/src/create-consumer-auth.ts。
// 这个消费者在结构上不可能在 secret、cookiePrefix、useSecureCookies、
// crossSubDomainCookies、trustedOrigins、session.cookieCache 或 plugins 上
// 与宿主漂移。
export const auth = createConsumerAuth({
  prisma: identityPrisma,
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  nodeEnv: serverEnv.NODE_ENV,
});
