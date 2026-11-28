import {
  repoFindUserByUsername,
  repoFindUserById,
  repoDeleteUserCascade,
  repoGetUserProfileStats,
  repoUpdateOwnProfile,
} from "./auth-repository";
import type {
  ServiceInputGetUserProfileByUsername,
  ServiceInputGetUserProfileById,
  ServiceInputDeleteAccount,
  ServiceInputGetUserProfileStats,
  ServiceInputUpdateOwnProfile,
  ServiceOutputUserProfile,
  ServiceOutputDeleteAccount,
  ServiceOutputUserProfileStats,
  ServiceOutputUpdateOwnProfile,
} from "./auth-service-dto";
import { createLogger } from "@/modules/languages/logging";
import { getAiUserStats } from "@/modules/languages/ai";
import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";

const log = createLogger("auth-service");

export async function serviceGetUserProfileByUsername(
  dto: ServiceInputGetUserProfileByUsername,
): Promise<ServiceOutputUserProfile> {
  log.debug("Getting user profile by username", { username: dto.username });
  return await repoFindUserByUsername(dto);
}

export async function serviceGetUserProfileById(
  dto: ServiceInputGetUserProfileById,
): Promise<ServiceOutputUserProfile> {
  log.debug("Getting user profile by id", { id: dto.id });
  return await repoFindUserById(dto);
}

export async function serviceGetUserProfileStats(
  dto: ServiceInputGetUserProfileStats,
): Promise<ServiceOutputUserProfileStats> {
  log.debug("Getting user profile stats", { userId: dto.userId });
  const repo = await repoGetUserProfileStats(dto);
  // 翻译/查词计数在 AI 模块的 ai_activity_log；本地日志只含非 AI 活动。
  try {
    const ai = await getAiUserStats(dto.userId);
    return {
      ...repo,
      translationsCount:
        ai.actions[AI_ACTIVITY_ACTIONS.TRANSLATE] ?? repo.translationsCount,
      lookupsCount:
        ai.actions[AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP] ?? repo.lookupsCount,
    };
  } catch {
    return repo; // AI 统计不可用时降级为本地统计（0）
  }
}

export async function serviceDeleteAccount(
  dto: ServiceInputDeleteAccount,
): Promise<ServiceOutputDeleteAccount> {
  log.info("Deleting account", { userId: dto.userId });
  return await repoDeleteUserCascade({ userId: dto.userId });
}

export async function serviceUpdateOwnProfile(
  dto: ServiceInputUpdateOwnProfile,
): Promise<ServiceOutputUpdateOwnProfile> {
  log.debug("Updating own profile", { userId: dto.userId });
  await repoUpdateOwnProfile(dto);
  return { success: true };
}
