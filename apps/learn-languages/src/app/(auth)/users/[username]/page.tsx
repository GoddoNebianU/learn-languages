import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import {
  actionGetUserProfileByUsername,
  actionGetUserProfileStats,
} from "@/modules/auth/auth-action";
import { actionGetDecksByUserId } from "@/modules/deck/deck-action";
import { actionGetFollowStatus } from "@/modules/follow/follow-action";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { UserProfileClient } from "./UserProfileClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `${username}'s Profile | Learn Languages`,
    description: `View ${username}'s profile, decks, and activity on Learn Languages.`,
  };
}

interface UserPageProps {
  params: Promise<{ username: string }>;
}

export default async function UserPage({ params }: UserPageProps) {
  if (!(await hasCapability("userProfile"))) notFound();
  const { username } = await params;

  if (username === "learn-languages") notFound();

  const currentUserId = await getCurrentUserId();

  const result = await actionGetUserProfileByUsername({ username });

  if (!result.success || !result.data) {
    notFound();
  }

  const user = result.data;

  const [decksResult, followStatus, statsResult] = await Promise.all([
    actionGetDecksByUserId({ userId: user.id }),
    actionGetFollowStatus({ targetUserId: user.id }),
    actionGetUserProfileStats({ userId: user.id }),
  ]);

  const decks = decksResult.success && decksResult.data ? decksResult.data : [];

  const profileStats =
    statsResult.success && statsResult.data
      ? statsResult.data
      : {
          enrolledCoursesCount: 0,
          completedLessonsCount: 0,
          translationsCount: 0,
          lookupsCount: 0,
        };

  const followersCount =
    followStatus.success && followStatus.data ? followStatus.data.followersCount : 0;
  const followingCount =
    followStatus.success && followStatus.data ? followStatus.data.followingCount : 0;
  const isFollowing =
    followStatus.success && followStatus.data ? followStatus.data.isFollowing : false;

  return (
    <UserProfileClient
      user={user}
      profileStats={profileStats}
      decks={decks}
      followersCount={followersCount}
      followingCount={followingCount}
      isFollowing={isFollowing}
      currentUserId={currentUserId}
      username={username}
    />
  );
}
