import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import {
  RepoInputFindUserByEmail,
  RepoInputFindUserById,
  RepoInputFindUserByUsername,
  RepoInputDeleteUserCascade,
  RepoInputGetUserProfileStats,
  RepoInputUpdateOwnProfile,
  RepoOutputUserProfile,
  RepoOutputDeleteUserCascade,
  RepoOutputUserProfileStats,
} from "./auth-repository-dto";

const log = createLogger("auth-repository");

// displayUsername/image are better-auth identity (auth.User); bio/streaks were
// split to UserProfile in T1. Do NOT add bio back here — read it via the relation.
const USER_IDENTITY_SELECT = {
  id: true,
  emailVerified: true,
  username: true,
  displayUsername: true,
  image: true,
  createdAt: true,
  updatedAt: true,
} as const;

const USER_PROFILE_SELECT = {
  bio: true,
  currentStreak: true,
  longestStreak: true,
  lastActiveDate: true,
} as const;

type SelectedUser = {
  id: string;
  emailVerified: boolean;
  username: string;
  displayUsername: string | null;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
  userProfile: {
    bio: string | null;
    currentStreak: number;
    longestStreak: number;
    lastActiveDate: Date | null;
  } | null;
};

// Streaks default to 0 (not null) when the profile row doesn't exist yet — a
// new user has a zero streak, matching the UserProfile @default(0) columns.
function flattenUserProfile(user: SelectedUser): NonNullable<RepoOutputUserProfile> {
  const { userProfile, ...rest } = user;
  return {
    ...rest,
    bio: userProfile?.bio ?? null,
    currentStreak: userProfile?.currentStreak ?? 0,
    longestStreak: userProfile?.longestStreak ?? 0,
    lastActiveDate: userProfile?.lastActiveDate ?? null,
  };
}

export async function repoFindUserByUsername(
  dto: RepoInputFindUserByUsername
): Promise<RepoOutputUserProfile> {
  const user = await prisma.user.findUnique({
    where: { username: dto.username },
    select: { ...USER_IDENTITY_SELECT, userProfile: { select: USER_PROFILE_SELECT } },
  });
  return user ? flattenUserProfile(user) : null;
}

export async function repoFindUserById(dto: RepoInputFindUserById): Promise<RepoOutputUserProfile> {
  const user = await prisma.user.findUnique({
    where: { id: dto.id },
    select: { ...USER_IDENTITY_SELECT, userProfile: { select: USER_PROFILE_SELECT } },
  });
  return user ? flattenUserProfile(user) : null;
}

export async function repoFindUserByEmail(
  dto: RepoInputFindUserByEmail
): Promise<RepoOutputUserProfile> {
  const user = await prisma.user.findUnique({
    where: { email: dto.email },
    select: { ...USER_IDENTITY_SELECT, userProfile: { select: USER_PROFILE_SELECT } },
  });
  return user ? flattenUserProfile(user) : null;
}

export async function repoGetUserProfileStats(
  dto: RepoInputGetUserProfileStats
): Promise<RepoOutputUserProfileStats> {
  const [enrolledCoursesCount, completedLessonsCount, activityGroups] = await Promise.all([
    prisma.courseEnrollment.count({ where: { userId: dto.userId } }),
    prisma.lessonProgress.count({ where: { userId: dto.userId, status: "completed" } }),
    prisma.activityLog.groupBy({
      by: ["action"],
      where: { userId: dto.userId },
      _count: { _all: true },
    }),
  ]);

  const countsByAction = new Map(activityGroups.map((g) => [g.action, g._count._all] as const));

  return {
    enrolledCoursesCount,
    completedLessonsCount,
    translationsCount: countsByAction.get(ACTIVITY_ACTIONS.TRANSLATOR.TRANSLATE) ?? 0,
    lookupsCount: countsByAction.get(ACTIVITY_ACTIONS.DICTIONARY.LOOKUP) ?? 0,
  };
}

export async function repoDeleteUserCascade(
  dto: RepoInputDeleteUserCascade
): Promise<RepoOutputDeleteUserCascade> {
  const { userId } = dto;

  log.info("Starting cascade delete for user", { userId });

  await prisma.$transaction(async (tx) => {
    await tx.card.deleteMany({
      where: { deck: { userId } },
    });

    await tx.deckFavorite.deleteMany({
      where: { userId },
    });

    await tx.deck.deleteMany({
      where: { userId },
    });

    await tx.follow.deleteMany({
      where: {
        OR: [{ followerId: userId }, { followingId: userId }],
      },
    });

    await tx.session.deleteMany({
      where: { userId },
    });

    await tx.account.deleteMany({
      where: { userId },
    });

    await tx.user.delete({
      where: { id: userId },
    });
  });

  log.info("Cascade delete completed for user", { userId });

  return { success: true };
}

export async function repoUpdateOwnProfile(dto: RepoInputUpdateOwnProfile): Promise<void> {
  // Profile row may not exist yet for a new user → upsert (not update).
  await prisma.$transaction([
    prisma.user.update({
      where: { id: dto.userId },
      data: {
        displayUsername: dto.displayUsername,
        image: dto.image,
      },
    }),
    prisma.userProfile.upsert({
      where: { userId: dto.userId },
      create: { userId: dto.userId, bio: dto.bio },
      update: { bio: dto.bio },
    }),
  ]);
  log.info("User profile updated", { userId: dto.userId });
}
