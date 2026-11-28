import { Link } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";
import { EmptyState } from "@goddonebianu/design-system/empty-state";

import type { FollowUser } from "@/features/profile/types";

interface UserListProps {
  users: FollowUser[];
  emptyMessage: string;
}

export function UserList({ users, emptyMessage }: UserListProps) {
  const { t } = useTranslation();

  if (users.length === 0) {
    return <EmptyState title={emptyMessage} />;
  }

  return (
    <div className="space-y-4">
      {users.map((user) => {
        const username = user.username || user.id;
        return (
          <Card variant="bordered" padding="md" clickable key={user.id}>
            <Link to="/users/$username" params={{ username }} className="flex items-center gap-4">
              {user.image ? (
                <img
                  src={user.image}
                  alt={user.displayUsername || user.username || t("user_profile.anonymous")}
                  width={48}
                  height={48}
                  className="h-12 w-12 flex-shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary-500">
                  <span className="text-lg font-bold text-white">
                    {(
                      (user.displayUsername || user.username || "?").charAt(0) || "?"
                    ).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-gray-900">
                  {user.displayUsername || user.username || t("user_profile.anonymous")}
                </div>
                {user.username && <div className="text-sm text-gray-500">@{user.username}</div>}
                {user.bio && <div className="mt-1 truncate text-sm text-gray-600">{user.bio}</div>}
              </div>
            </Link>
          </Card>
        );
      })}
    </div>
  );
}
