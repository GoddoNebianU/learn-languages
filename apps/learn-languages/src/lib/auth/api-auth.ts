import { prisma } from "../db";
import { hashApiKey } from "@/modules/api-key/api-key-service";
import { createLogger } from "@/lib/logger";

const log = createLogger("api-auth");

/**
 * 校验 REST 请求中的 Bearer API 密钥。有效则返回 userId，否则返回 null。更新
 * lastUsedAt（fire-and-forget）。已吊销 / 过期的密钥会被记为安全信号（有人在尝试
 * 已知但无效的 token）。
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
