// @public

import { validate } from "@/modules/languages/validate";
import { getCurrentUserId } from "@/modules/languages/context";
import {
  serviceGetFollowers,
  serviceGetFollowing,
  serviceGetFollowStatus,
  serviceToggleFollow,
} from "./follow-service";
import {
  schemaActionInputGetFollowers,
  schemaActionInputGetFollowing,
  schemaActionInputGetFollowStatus,
  schemaActionInputToggleFollow,
} from "./follow-action-dto";
import {
  UNAUTHORIZED_RESULT,
  withActionErrorHandling,
} from "@/modules/languages/action-result";
import { logActivity } from "@/modules/languages/domains/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/languages/domains/activity/activity-constants";

// @public
export async function actionToggleFollow(input: unknown) {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const dto = validate(input, schemaActionInputToggleFollow);
    const result = await serviceToggleFollow({
      currentUserId: userId,
      targetUserId: dto.targetUserId,
    });
    await logActivity({
      userId,
      action: result.isFollowing
        ? ACTIVITY_ACTIONS.FOLLOW.CREATE
        : ACTIVITY_ACTIONS.FOLLOW.DELETE,
      entityType: "user",
      entityId: dto.targetUserId,
    });
    return {
      success: true,
      message: "Follow toggled successfully",
      data: result,
    };
  }, "Failed to toggle follow");
}

// @public
export async function actionGetFollowStatus(input: unknown) {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();

    const dto = validate(input, schemaActionInputGetFollowStatus);
    const result = await serviceGetFollowStatus({
      currentUserId: userId,
      targetUserId: dto.targetUserId,
    });
    return {
      success: true,
      message: "Follow status retrieved successfully",
      data: result,
    };
  }, "Failed to get follow status");
}

// @public
export async function actionGetFollowers(input: unknown) {
  return withActionErrorHandling(async () => {
    const dto = validate(input, schemaActionInputGetFollowers);
    const result = await serviceGetFollowers({
      userId: dto.userId,
      page: dto.page,
      limit: dto.limit,
    });
    return {
      success: true,
      message: "Followers retrieved successfully",
      data: result,
    };
  }, "Failed to get followers");
}

// @public
export async function actionGetFollowing(input: unknown) {
  return withActionErrorHandling(async () => {
    const dto = validate(input, schemaActionInputGetFollowing);
    const result = await serviceGetFollowing({
      userId: dto.userId,
      page: dto.page,
      limit: dto.limit,
    });
    return {
      success: true,
      message: "Following retrieved successfully",
      data: result,
    };
  }, "Failed to get following");
}
