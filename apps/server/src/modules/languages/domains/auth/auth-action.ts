import {
  UNAUTHORIZED_RESULT,
  withActionErrorHandling,
} from "@/modules/languages/action-result";
import { errorMessage } from "@/lib/errors";
import { getLanguagesAuth } from "@/modules/languages/auth-runtime";
import { createLogger } from "@/modules/languages/logging";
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
import { logActivity } from "@/modules/languages/domains/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/languages/domains/activity/activity-constants";
import {
  getCurrentUserId,
  getRequestHeaders,
} from "@/modules/languages/context";

const log = createLogger("auth-action");

// @public
export async function actionGetUserProfileByUsername(
  dto: ActionInputGetUserProfileByUsername,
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
    "Failed to retrieve user profile",
  );
}

// @public
export async function actionGetUserProfileStats(
  dto: ActionInputGetUserProfileStats,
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
    "Failed to retrieve user profile stats",
  );
}

// @public
export async function actionDeleteAccount(): Promise<ActionOutputDeleteAccount> {
  return withActionErrorHandling(
    async () => {
      const userId = await getCurrentUserId();
      if (!userId) {
        return UNAUTHORIZED_RESULT;
      }

      try {
        await getLanguagesAuth().api.signOut({ headers: getRequestHeaders() });
      } catch (e) {
        log.debug("SignOut failed during account deletion, continuing", {
          error: errorMessage(e),
        });
      }

      const result = await serviceDeleteAccount({ userId });

      if (!result.success) {
        return { success: false, message: "Failed to delete account" };
      }

      await logActivity({
        userId,
        action: ACTIVITY_ACTIONS.AUTH.DELETE_ACCOUNT,
        entityType: "user",
        entityId: userId,
      });

      return { success: true, message: "Account deleted successfully" };
    },
    "Failed to delete account",
    "Failed to delete account",
  );
}

export async function actionUpdateOwnProfile(
  dto: ActionInputUpdateOwnProfile,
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
    "Failed to update profile",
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
    "Failed to retrieve profile",
  );
}
