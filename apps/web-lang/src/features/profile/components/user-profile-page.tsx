import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Spinner } from "@goddonebianu/design-system/spinner";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useCapabilities, useSession } from "@/lib/queries";
import { deckListSchema, type Deck } from "@/features/decks/types";
import {
  followStatusSchema,
  userProfileSchema,
  userProfileStatsSchema,
  type FollowStatus,
  type UserProfile,
  type UserProfileStats,
} from "@/features/profile/types";
import { UserProfileClient } from "@/features/profile/components/user-profile-client";

const EMPTY_STATS: UserProfileStats = {
  enrolledCoursesCount: 0,
  completedLessonsCount: 0,
  translationsCount: 0,
  lookupsCount: 0,
};

const EMPTY_FOLLOW: FollowStatus = {
  isFollowing: false,
  followersCount: 0,
  followingCount: 0,
};

interface UserProfilePageProps {
  username: string;
}

interface LoadedProfile {
  user: UserProfile;
  stats: UserProfileStats;
  decks: Deck[];
  follow: FollowStatus;
  requestedUsername: string;
}

export function UserProfilePage({ username }: UserProfilePageProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = useSession();
  const capabilities = useCapabilities();
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null);

  useEffect(() => {
    if (!capabilities.userProfile || username === "learn-languages") {
      navigate({ to: "/", replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const profileResult = await callAction<unknown>("getUserProfileByUsername", { username });
        const user = parseActionData(userProfileSchema, profileResult);
        if (cancelled) return;
        if (!profileResult.success || !user) {
          navigate({ to: "/", replace: true });
          return;
        }

        const [decksResult, followResult, statsResult] = await Promise.all([
          callAction<unknown>("getDecksByUserId", { userId: user.id }),
          callAction<unknown>("getFollowStatus", { targetUserId: user.id }),
          callAction<unknown>("getUserProfileStats", { userId: user.id }),
        ]);
        if (cancelled) return;

        setLoaded({
          user,
          stats: parseActionData(userProfileStatsSchema, statsResult) ?? EMPTY_STATS,
          decks: parseActionData(deckListSchema, decksResult) ?? [],
          follow: parseActionData(followStatusSchema, followResult) ?? EMPTY_FOLLOW,
          requestedUsername: username,
        });
      } catch {
        if (!cancelled) navigate({ to: "/", replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [username, capabilities.userProfile, navigate]);

  if (!loaded) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  return (
    <UserProfileClient
      user={loaded.user}
      profileStats={loaded.stats}
      decks={loaded.decks}
      followersCount={loaded.follow.followersCount}
      followingCount={loaded.follow.followingCount}
      isFollowing={loaded.follow.isFollowing}
      currentUserId={session.user?.id ?? null}
      username={loaded.requestedUsername}
    />
  );
}
