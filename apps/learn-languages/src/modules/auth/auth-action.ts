"use server";

import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import { errorMessage } from "@/lib/errors";
import { auth } from "@/lib/auth";
import { hostLogoutUrl } from "@/lib/auth-redirect";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createLogger } from "@/lib/logger";
import {
  type ActionInputGetUserProfileByUsername,
  type ActionInputGetUserProfileStats,
  type ActionInputUpdateOwnProfile,
  type ActionOutputDeleteAccount,
  type ActionOutputGetCurrentUserProfile,
  type ActionOutputUserProfile,
  type ActionOutputUserProfileStats,
  type ActionOutputUpdateOwnProfile,
  validateActionInputGetUserProfileStats,
  validateActionInputUpdateOwnProfile,
} from "./auth-action-dto";
import {
  serviceGetUserProfileByUsername,
  serviceGetUserProfileById,
  serviceGetUserProfileStats,
  serviceDeleteAccount,
  serviceUpdateOwnProfile,
} from "./auth-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { getCurrentUserId } from "@/modules/shared/action-utils";

const log = createLogger("auth-action");

export async function signOutAction() {
  try {
    const userId = await getCurrentUserId();
    await auth.api.signOut({
      headers: await headers(),
    });
    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.AUTH.LOGOUT,
      entityType: "session",
    });

    // 然后交由宿主处理：子域的响应无法删除父域（`.lernu.cc`）的 cookie——只有设置它的
    // 宿主才能删（RFC 6265）。
    redirect(hostLogoutUrl());
  } catch (e) {
    // redirect() 会抛出 NEXT_REDIRECT，必须重新抛出，不能吞掉。
    if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) {
      throw e;
    }
    log.error("Sign out failed", { error: e });
    redirect(hostLogoutUrl());
  }
}

// @public
export async function actionGetUserProfileByUsername(
  dto: ActionInputGetUserProfileByUsername
): Promise<ActionOutputUserProfile> {
  return withActionErrorHandling(
    async () => {
      const userProfile = await serviceGetUserProfileByUsername(dto);

      if (!userProfile) {
        return {
          success: false,
          message: "User not found",
        };
      }

      return {
        success: true,
        message: "User profile retrieved successfully",
        data: userProfile,
      };
    },
    "Failed to retrieve user profile",
    "Failed to retrieve user profile"
  );
}

// @public
export async function actionGetUserProfileStats(
  dto: ActionInputGetUserProfileStats
): Promise<ActionOutputUserProfileStats> {
  return withActionErrorHandling(
    async () => {
      const validated = validateActionInputGetUserProfileStats(dto);
      const stats = await serviceGetUserProfileStats(validated);

      return {
        success: true,
        message: "User profile stats retrieved successfully",
        data: stats,
      };
    },
    "Failed to retrieve user profile stats",
    "Failed to retrieve user profile stats"
  );
}

// @public
export async function actionDeleteAccount(): Promise<ActionOutputDeleteAccount> {
  return withActionErrorHandling(
    async () => {
      const session = await auth.api.getSession({ headers: await headers() });
      if (!session?.user?.id) {
        return UNAUTHORIZED_RESULT;
      }

      // 先在 session 仍存在于 DB 时登出。软失败：即使 signOut 抛错，我们仍要删除账号。
      try {
        await auth.api.signOut({ headers: await headers() });
      } catch (e) {
        log.debug("SignOut failed during account deletion, continuing", { error: errorMessage(e) });
      }

      const result = await serviceDeleteAccount({ userId: session.user.id });

      if (!result.success) {
        return { success: false, message: "Failed to delete account" };
      }

      await logActivity({
        userId: session.user.id,
        action: ACTIVITY_ACTIONS.AUTH.DELETE_ACCOUNT,
        entityType: "user",
        entityId: session.user.id,
      });

      return { success: true, message: "Account deleted successfully" };
    },
    "Failed to delete account",
    "Failed to delete account"
  );
}

export async function actionUpdateOwnProfile(
  dto: ActionInputUpdateOwnProfile
): Promise<ActionOutputUpdateOwnProfile> {
  return withActionErrorHandling(
    async () => {
      const userId = await getCurrentUserId();
      if (!userId) {
        return UNAUTHORIZED_RESULT;
      }

      const validated = validateActionInputUpdateOwnProfile(dto);

      await serviceUpdateOwnProfile({
        userId,
        displayUsername: validated.displayUsername ?? null,
        bio: validated.bio ?? null,
        image: validated.image ?? null,
      });

      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.AUTH.PROFILE_UPDATE,
        entityType: "user",
        entityId: userId,
      });

      return { success: true, message: "Profile updated successfully" };
    },
    "Failed to update profile",
    "Failed to update profile"
  );
}

export async function actionGetCurrentUserProfile(): Promise<ActionOutputGetCurrentUserProfile> {
  return withActionErrorHandling(
    async () => {
      const userId = await getCurrentUserId();
      if (!userId) {
        return UNAUTHORIZED_RESULT;
      }

      const profile = await serviceGetUserProfileById({ id: userId });
      if (!profile) {
        return { success: false, message: "User not found" };
      }

      return {
        success: true,
        message: "Profile retrieved successfully",
        data: {
          displayUsername: profile.displayUsername,
          bio: profile.bio,
          image: profile.image,
        },
      };
    },
    "Failed to retrieve profile",
    "Failed to retrieve profile"
  );
}
