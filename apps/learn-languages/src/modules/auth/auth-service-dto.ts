export type ServiceInputGetUserProfileByUsername = {
  username: string;
};

export type ServiceInputGetUserProfileById = {
  id: string;
};

export type ServiceOutputUserProfile = {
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

export type ServiceInputGetUserProfileStats = {
  userId: string;
};

export type ServiceOutputUserProfileStats = {
  enrolledCoursesCount: number;
  completedLessonsCount: number;
  translationsCount: number;
  lookupsCount: number;
};

export type ServiceInputDeleteAccount = {
  userId: string;
};

export type ServiceOutputDeleteAccount = {
  success: boolean;
};
