export type RepoInputCheckFollow = {
  followerId: string;
  followingId: string;
};

export type RepoInputGetFollowers = {
  userId: string;
  page?: number;
  limit?: number;
};

export type RepoInputGetFollowing = {
  userId: string;
  page?: number;
  limit?: number;
};

export type RepoOutputFollowWithUser = {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: Date;
  user: {
    id: string;
    username: string | null;
    displayUsername: string | null;
    image: string | null;
    bio: string | null;
  };
};

export type RepoOutputFollowerCount = number;
export type RepoOutputFollowingCount = number;
export type RepoOutputIsFollowing = boolean;
export type RepoOutputToggleFollow = {
  isFollowing: boolean;
  followersCount: number;
};
