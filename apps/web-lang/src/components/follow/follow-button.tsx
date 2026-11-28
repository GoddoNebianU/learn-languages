import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";

import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useAuthToast } from "@/lib/use-auth-toast";
import { toggleFollowSchema } from "@/features/profile/types";

interface FollowButtonProps {
  targetUserId: string;
  initialIsFollowing: boolean;
  onFollowChange?: (isFollowing: boolean, followersCount: number) => void;
}

export function FollowButton({
  targetUserId,
  initialIsFollowing,
  onFollowChange,
}: FollowButtonProps) {
  const { t } = useTranslation();
  const { handleError, handleResultMessage } = useAuthToast();
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isPending, setIsPending] = useState(false);

  const handleToggleFollow = async () => {
    setIsPending(true);
    try {
      const result = await callAction<unknown>("toggleFollow", { targetUserId });
      const data = parseActionData(toggleFollowSchema, result);
      if (result.success && data) {
        setIsFollowing(data.isFollowing);
        onFollowChange?.(data.isFollowing, data.followersCount);
      } else {
        handleResultMessage(result.message, t("follow.followFailed"));
      }
    } catch (error) {
      handleError(error, t("follow.followFailed"));
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button
      variant={isFollowing ? "secondary" : "default"}
      onClick={() => void handleToggleFollow()}
      disabled={isPending}
      loading={isPending}
    >
      {isFollowing ? t("follow.following") : t("follow.follow")}
    </Button>
  );
}
