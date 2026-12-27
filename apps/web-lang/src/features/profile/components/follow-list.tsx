import { Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { t } from "@/lib/i18n";
import { Card } from "@/ui/card";
import { Spinner } from "@/ui/spinner";
import { UserList } from "@/components/follow/user-list";
import { callAction } from "@/lib/api";
import { useCapabilities } from "@/lib/queries";
import { followListSchema } from "../types";

export function FollowList({
  username,
  direction,
}: {
  username: string;
  direction: "followers" | "following";
}) {
  const enabled = useCapabilities().userProfile && username !== "learn-languages";
  const { data, isError } = useQuery({
    queryKey: ["follow", username, direction],
    enabled,
    staleTime: 0,
    queryFn: async () => {
      const result = await callAction("getFollowList", { username, direction });
      return followListSchema.parse(result.data);
    },
  });
  if (!enabled || isError) return <Navigate to="/" replace />;
  if (!data)
    return (
      <div className="flex justify-center py-16">
        <Spinner size={24} aria-label={t("common.loading")} />
      </div>
    );
  const followers = direction === "followers";
  return (
    <Card padding="md">
      <h1 className="mb-6 text-2xl font-bold text-gray-800">
        {t(followers ? "follow.followersOf" : "follow.followingOf", { username: data.name })}
      </h1>
      <UserList
        users={data.users}
        emptyMessage={t(followers ? "follow.noFollowers" : "follow.noFollowing")}
      />
    </Card>
  );
}
