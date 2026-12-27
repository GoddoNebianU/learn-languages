import { ACTIVITY_ACTIONS } from "../activity/activity-constants";
import { z } from "zod";
import { getDb } from "@/db";
import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";
import { getRequestContext } from "@/modules/auth/request-context";
import { requireActionUser } from "../../action-result";

import { validate } from "../../validate";
import { logActivity } from "../../activity";

const profileFields = {
  displayUsername: true,
  image: true,
  userProfile: { select: { bio: true } },
} as const;
const profileInput = z.object({
  displayUsername: z.string().trim().max(50).nullish(),
  bio: z.string().trim().max(200).nullish(),
  image: z.string().trim().max(500).nullish(),
});

export async function actionGetUserProfileByUsername(input: unknown) {
  const where = validate(input, z.object({ username: z.string().min(1) }));
  const user = await getDb().user.findUnique({
    where,
    select: {
      ...profileFields,
      id: true,
      username: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
      userProfile: {
        select: {
          bio: true,
          currentStreak: true,
          longestStreak: true,
          lastActiveDate: true,
        },
      },
    },
  });
  if (!user) return { success: false, message: "User not found" };
  const { userProfile, ...identity } = user;
  return {
    success: true,
    message: "OK",
    data: {
      ...identity,
      bio: userProfile?.bio ?? null,
      currentStreak: userProfile?.currentStreak ?? 0,
      longestStreak: userProfile?.longestStreak ?? 0,
      lastActiveDate: userProfile?.lastActiveDate ?? null,
    },
  };
}

export async function actionGetUserProfileStats(input: unknown) {
  const { userId } = validate(input, z.object({ userId: z.string().min(1) }));
  const [
    enrolledCoursesCount,
    completedLessonsCount,
    translationsCount,
    lookupsCount,
  ] = await Promise.all([
    getDb().courseEnrollment.count({ where: { userId } }),
    getDb().lessonProgress.count({ where: { userId, status: "COMPLETED" } }),
    getDb().aiActivityLog.count({
      where: { userId, action: AI_ACTIVITY_ACTIONS.TRANSLATE },
    }),
    getDb().aiActivityLog.count({
      where: { userId, action: AI_ACTIVITY_ACTIONS.DICTIONARY_LOOKUP },
    }),
  ]);
  return {
    success: true,
    message: "OK",
    data: {
      enrolledCoursesCount,
      completedLessonsCount,
      translationsCount,
      lookupsCount,
    },
  };
}

export async function actionGetCurrentUserProfile() {
  const user = await getDb().user.findUnique({
    where: { id: requireActionUser() },
    select: profileFields,
  });
  if (!user) return { success: false, message: "User not found" };
  const { userProfile, ...identity } = user;
  return {
    success: true,
    message: "OK",
    data: { ...identity, bio: userProfile?.bio ?? null },
  };
}

export async function actionUpdateOwnProfile(input: unknown) {
  const userId = requireActionUser();
  const { bio, ...identity } = validate(input, profileInput);
  await getDb().user.update({
    where: { id: userId },
    data: {
      ...identity,
      userProfile:
        bio === undefined
          ? undefined
          : { upsert: { create: { bio }, update: { bio } } },
    },
  });
  await logActivity({
    userId,
    action: ACTIVITY_ACTIONS.AUTH.PROFILE_UPDATE,
    entityType: "user",
    entityId: userId,
  });
  return { success: true, message: "Profile updated successfully" };
}

export async function actionDeleteAccount() {
  const userId = requireActionUser();
  const context = getRequestContext();
  await context?.auth?.api.signOut({ headers: context.headers });
  await getDb().$transaction([
    getDb().aiActivityLog.deleteMany({ where: { userId } }),
    getDb().user.delete({ where: { id: userId } }),
  ]);
  await logActivity({
    userId: null,
    action: ACTIVITY_ACTIONS.AUTH.DELETE_ACCOUNT,
    entityType: "user",
    entityId: userId,
  });
  return { success: true, message: "Account deleted successfully" };
}
