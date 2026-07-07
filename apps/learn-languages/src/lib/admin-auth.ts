import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { ADMIN } from "@/config/app";

const log = createLogger("admin-auth");

const {
  COOKIE_NAME,
  JWT_ALGORITHM,
  SESSION_TTL,
  JWT_ISSUER,
  JWT_AUDIENCE,
  COOKIE_MAX_AGE_S,
} = ADMIN;

function getSecret(): Uint8Array {
  return new TextEncoder().encode(serverEnv.ADMIN_JWT_SECRET || serverEnv.BETTER_AUTH_SECRET);
}

export function getAdminPassword(): string {
  return serverEnv.ADMIN_PASSWORD;
}

export async function createAdminSession(): Promise<void> {
  const secret = getSecret();
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setExpirationTime(SESSION_TTL)
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: serverEnv.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: COOKIE_MAX_AGE_S,
  });

  log.info("Admin session created");
}

export async function verifyAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return false;

    const secret = getSecret();
    const { payload } = await jwtVerify(token, secret, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    return payload.role === "admin";
  } catch {
    log.warn("Admin session verification failed");
    return false;
  }
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  log.info("Admin session cleared");
}
