import { createMiddleware } from "hono/factory";
import type { AppVariables } from "@/types";
import { createLogger } from "@/modules/languages/logging";
import { hashApiKey } from "@/modules/languages/domains/api-key/api-key-service";
import { prisma } from "@/modules/languages/db";

const log = createLogger("api-auth");

/**
 * 校验 REST 请求中的 Bearer API 密钥。有效则返回 userId，否则返回 null。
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
    log.warn("API key rejected: expired", {
      keyId: apiKey.id,
      userId: apiKey.userId,
    });
    return null;
  }

  void prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  return apiKey.userId;
}

/** `/api/v1/*` 的 Bearer API key 认证；保持旧 401 `{ error }` 契约。 */
export function apiKeyMiddleware() {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const userId = await getApiUserId(c.req.raw);
    if (!userId) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    c.set("userId", userId);
    await next();
  });
}
