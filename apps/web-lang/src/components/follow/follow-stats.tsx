import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { FollowButton } from "@/components/follow/follow-button";

interface FollowStatsProps {
  userId: string;
  initialFollowersCount: number;
  initialFollowingCount: number;
  initialIsFollowing: boolean;
  currentUserId?: string;
  isOwnProfile: boolean;
  username: string;
}

export function FollowStats({
  userId,
  initialFollowersCount,
  initialFollowingCount,
  initialIsFollowing,
  currentUserId,
  isOwnProfile,
  username,
}: FollowStatsProps) {
  const { t } = useTranslation();
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);

  const handleFollowChange = (_isFollowing: boolean, count: number) => {
    setFollowersCount(count);
  };

  return (
    <div className="flex items-center gap-4">
      <Link
        to="/users/$username/followers"
        params={{ username }}
        className="text-sm text-gray-600 transition-colors hover:text-primary-500"
      >
        <span className="font-semibold text-gray-900">{followersCount}</span>{" "}
        {t("follow.followers")}
      </Link>
      <Link
        to="/users/$username/following"
        params={{ username }}
        className="text-sm text-gray-600 transition-colors hover:text-primary-500"
      >
        <span className="font-semibold text-gray-900">{initialFollowingCount}</span>{" "}
        {t("follow.following")}
      </Link>
      {currentUserId && !isOwnProfile && (
        <FollowButton
          targetUserId={userId}
          initialIsFollowing={initialIsFollowing}
          onFollowChange={handleFollowChange}
        />
      )}
    </div>
  );
}
