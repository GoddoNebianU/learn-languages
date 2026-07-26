import Image from "next/image";
import Link from "next/link";
import { Card } from "@goddonebianu/design-system/card";
import { EmptyState } from "@goddonebianu/design-system/empty-state";

interface UserItem {
  id: string;
  username: string | null;
  displayUsername: string | null;
  image: string | null;
  bio: string | null;
}

interface UserListProps {
  users: UserItem[];
  emptyMessage: string;
}

export function UserList({ users, emptyMessage }: UserListProps) {
  if (users.length === 0) {
    return <EmptyState title={emptyMessage} />;
  }

  return (
    <div className="space-y-4">
      {users.map((user) => (
        <Card variant="bordered" padding="md" clickable key={user.id}>
          <Link
            href={`/users/${user.username || user.id}`}
            className="flex items-center gap-4"
          >
            {user.image ? (
              <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-full">
                <Image
                  src={user.image}
                  alt={user.displayUsername || user.username || "User"}
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
            ) : (
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary-500">
                <span className="text-lg font-bold text-white">
                  {(user.displayUsername || user.username || "U")[0].toUpperCase()}
                </span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-gray-900">
                {user.displayUsername || user.username || "Anonymous"}
              </div>
              {user.username && <div className="text-sm text-gray-500">@{user.username}</div>}
              {user.bio && <div className="mt-1 truncate text-sm text-gray-600">{user.bio}</div>}
            </div>
          </Link>
        </Card>
      ))}
    </div>
  );
}
