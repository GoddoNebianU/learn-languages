// auth 模块的 repository 层 DTO——用户资料操作

// 用户资料数据类型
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

// 输入类型
export type RepoInputFindUserByUsername = {
  username: string;
};

export type RepoInputFindUserById = {
  id: string;
};

export type RepoInputFindUserByEmail = {
  email: string;
};

// 删除用户级联类型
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
