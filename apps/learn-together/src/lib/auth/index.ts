import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";

import { prisma } from "../db";
import { serverEnv } from "../env";

// Thin consumer instance.
//
// learn-together never owns the auth lifecycle: signup, email verification,
// IP throttling, signup/login hooks and audit databaseHooks all live on the
// learn-everything SSO host (lernu.cc). Sessions are issued there and shared
// cross-subdomain via the `.lernu.cc` cookie. Together only needs to validate
// that cookie against the same DB + secret, so this instance is read-mostly:
// `auth.api.getSession` (used by getCurrentUserId) is the primary surface.
// The host's full instance remains the source of truth for writes — this
// mirror carries NO signup/emailVerification/hooks/databaseHooks.
//
// useSecureCookies is pinned to production-only instead of letting better-auth
// derive it from BETTER_AUTH_URL's protocol. In dev the host serves http
// (→ derived false → plain cookie name) while consumers may serve https via
// experimental-https (→ derived true → `__Secure-`-prefixed cookie name); the
// asymmetry meant consumers could not read the host's session cookie. Pinning
// both ends to "secure only in prod" makes the cookie name identical in every
// environment (T12 lesson, shared with learn-languages).
export const auth = betterAuth({
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  advanced: {
    useSecureCookies: serverEnv.NODE_ENV === "production",
    crossSubDomainCookies: {
      enabled: true,
      domain: "lernu.cc",
    },
  },
  trustedOrigins: ["https://lernu.cc", "https://lang.lernu.cc", "https://together.lernu.cc"],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  plugins: [nextCookies(), username()],
});
