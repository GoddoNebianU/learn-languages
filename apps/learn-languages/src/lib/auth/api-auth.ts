import { prisma } from "../db";
import { hashApiKey } from "@/modules/api-key/api-key-service";
import { createLogger } from "@/lib/logger";

const log = createLogger("api-auth");

/**
 * Verify a Bearer API key from a REST request. Returns userId if valid, null otherwise.
 * Updates lastUsedAt (fire-and-forget). Revoked/expired keys are logged as
 * security signals (someone is trying a known-but-invalid token).
 */
export async function getApiUserId(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;

  const token = auth.slice(7);
  if (!token.startsWith("ll_")) return null;

  const keyHash = hashApiKey(token);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: { id: true, userId: true, revokedAt: true, expiresAt: true },
  });

  if (!apiKey) return null;
  if (apiKey.revokedAt) {
    log.warn("API key rejected: revoked", { keyId: apiKey.id });
    return null;
  }
  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    log.warn("API key rejected: expired", { keyId: apiKey.id, userId: apiKey.userId });
    return null;
  }

  void prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  return apiKey.userId;
}
