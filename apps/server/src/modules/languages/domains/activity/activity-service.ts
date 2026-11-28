import type { LogActivityParams } from "@/modules/languages/domains/activity/activity-service-dto";
import { logActivity as logLanguageActivity } from "@/modules/languages/activity";
import { getLanguagesDb } from "@/modules/languages/db";

/**
 * 兼容旧 `logActivity(params)` 调用点：IP/UA 由 language ALS 提供，
 * 数据库 client 由 languages 单例提供。
 */
export async function logActivity(params: LogActivityParams): Promise<void> {
  await logLanguageActivity(getLanguagesDb(), {
    userId: params.userId,
    action: params.action,
    entityType: params.entityType ?? null,
    entityId: params.entityId ?? null,
    metadata: params.metadata,
    ip: params.ip,
    userAgent: params.userAgent,
  });
}
