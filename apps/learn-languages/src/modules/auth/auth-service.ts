import { auth } from "@/lib/auth";
import {
  repoFindUserByUsername,
  repoFindUserById,
  repoDeleteUserCascade,
  repoGetUserProfileStats,
  repoUpdateOwnProfile,
} from "./auth-repository";
import {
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
import { createLogger } from "@/lib/logger";

const log = createLogger("auth-service");

export async function serviceGetUserProfileByUsername(
  dto: ServiceInputGetUserProfileByUsername
): Promise<ServiceOutputUserProfile> {
  log.debug("Getting user profile by username", { username: dto.username });
  return await repoFindUserByUsername(dto);
}

export async function serviceGetUserProfileById(
  dto: ServiceInputGetUserProfileById
): Promise<ServiceOutputUserProfile> {
  log.debug("Getting user profile by id", { id: dto.id });
  return await repoFindUserById(dto);
}

export async function serviceGetUserProfileStats(
  dto: ServiceInputGetUserProfileStats
): Promise<ServiceOutputUserProfileStats> {
  log.debug("Getting user profile stats", { userId: dto.userId });
  return await repoGetUserProfileStats(dto);
}

export async function serviceDeleteAccount(
  dto: ServiceInputDeleteAccount
): Promise<ServiceOutputDeleteAccount> {
  log.info("Deleting account", { userId: dto.userId });
  return await repoDeleteUserCascade({ userId: dto.userId });
}

export async function serviceUpdateOwnProfile(
  dto: ServiceInputUpdateOwnProfile
): Promise<ServiceOutputUpdateOwnProfile> {
  log.debug("Updating own profile", { userId: dto.userId });
  await repoUpdateOwnProfile(dto);
  return { success: true };
}
