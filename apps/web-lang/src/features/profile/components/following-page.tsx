import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";
import { Spinner } from "@goddonebianu/design-system/spinner";

import { UserList } from "@/components/follow/user-list";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { useCapabilities } from "@/lib/queries";
import {
  followingResponseSchema,
  userProfileSchema,
  type FollowUser,
} from "@/features/profile/types";

interface FollowingPageProps {
  username: string;
}

export function FollowingPage({ username }: FollowingPageProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const capabilities = useCapabilities();
  const [users, setUsers] = useState<FollowUser[] | null>(null);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (!capabilities.userProfile || username === "learn-languages") {
      navigate({ to: "/", replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const profileResult = await callAction<unknown>("getUserProfileByUsername", { username });
        const profile = parseActionData(userProfileSchema, profileResult);
        if (cancelled) return;
        if (!profileResult.success || !profile) {
          navigate({ to: "/", replace: true });
          return;
        }

        const listResult = await callAction<unknown>("getFollowing", {
          userId: profile.id,
          page: 1,
          limit: 50,
        });
        const data = parseActionData(followingResponseSchema, listResult);
        if (cancelled) return;

        setTitle(
          t("follow.followingOf", {
            username: profile.displayUsername || profile.username || t("user_profile.anonymous"),
          })
        );
        setUsers(data ? data.following.map((entry) => entry.user) : []);
      } catch {
        if (!cancelled) navigate({ to: "/", replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [username, capabilities.userProfile, navigate, t]);

  if (!users) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  }

  return (
    <Card padding="md">
      <h1 className="mb-6 text-2xl font-bold text-gray-800">{title}</h1>
      <UserList users={users} emptyMessage={t("follow.noFollowing")} />
    </Card>
  );
}
