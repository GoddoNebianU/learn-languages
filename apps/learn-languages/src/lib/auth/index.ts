import { prisma } from "../db";
import { serverEnv } from "../env";
import { createConsumerAuth } from "@lernu/auth-tooling/create-consumer-auth";

// 经共享工厂创建的薄消费者实例。SSO 配置（secret、cookiePrefix、useSecureCookies、
// crossSubDomainCookies、trustedOrigins、session.cookieCache、plugins）都焊在工厂
// 里——本消费者在这些维度上结构上不可能与宿主漂移。完整配置见
// packages/auth-tooling/src/create-consumer-auth.ts。
export const auth = createConsumerAuth({
  prisma,
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  nodeEnv: serverEnv.NODE_ENV,
});
