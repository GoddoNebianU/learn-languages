// Repository layer DTOs for auth module - User profile operations

// User profile data types
export type RepoOutputUserProfile = {
  id: string;
  emailVerified: boolean;
  username: string | null;
  displayUsername: string | null;
  image: string | null;
  bio: string | null;
  createdAt: Date;
  updatedAt: Date;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: Date | null;
} | null;

export type RepoInputGetUserProfileStats = {
  userId: string;
};

export type RepoOutputUserProfileStats = {
  enrolledCoursesCount: number;
  completedLessonsCount: number;
  translationsCount: number;
  lookupsCount: number;
};

// Input types
export type RepoInputFindUserByUsername = {
  username: string;
};

export type RepoInputFindUserById = {
  id: string;
};

export type RepoInputFindUserByEmail = {
  email: string;
};

// Delete user cascade types
export type RepoInputDeleteUserCascade = {
  userId: string;
};

export type RepoOutputDeleteUserCascade = {
  success: boolean;
};

export type RepoInputUpdateOwnProfile = {
  userId: string;
  displayUsername: string | null;
  bio: string | null;
  image: string | null;
};
