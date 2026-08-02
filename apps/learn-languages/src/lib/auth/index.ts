import { prisma } from "../db";
import { serverEnv } from "../env";
import { createConsumerAuth } from "@lernu/auth-tooling/create-consumer-auth";

// Thin consumer instance created via the shared factory.
// The SSO config (secret, cookiePrefix, useSecureCookies, crossSubDomainCookies,
// trustedOrigins, session.cookieCache, plugins) is baked into the factory —
// this consumer structurally CANNOT drift from the host on those dimensions.
// See packages/auth-tooling/src/create-consumer-auth.ts for the full config.
export const auth = createConsumerAuth({
  prisma,
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  nodeEnv: serverEnv.NODE_ENV,
});
