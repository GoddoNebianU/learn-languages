import { prisma } from "../db";
import { serverEnv } from "../env";
import { createConsumerAuth } from "@lernu/auth-tooling/create-consumer-auth";

// Thin consumer instance created via the shared factory.
// The SSO config is baked into the factory — see packages/auth-tooling/src/
// create-consumer-auth.ts. This consumer structurally CANNOT drift from the
// host on secret, cookiePrefix, useSecureCookies, crossSubDomainCookies,
// trustedOrigins, session.cookieCache, or plugins.
export const auth = createConsumerAuth({
  prisma,
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  nodeEnv: serverEnv.NODE_ENV,
});
