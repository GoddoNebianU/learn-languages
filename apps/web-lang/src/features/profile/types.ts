import { z } from "zod";

export const userProfileSchema = z.object({
  id: z.string(),
  emailVerified: z.boolean(),
  username: z.string().nullish(),
  displayUsername: z.string().nullish(),
  image: z.string().nullish(),
  bio: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string(),
  currentStreak: z.number(),
  longestStreak: z.number(),
  lastActiveDate: z.string().nullish(),
});

export const userProfileStatsSchema = z.object({
  enrolledCoursesCount: z.number(),
  completedLessonsCount: z.number(),
  translationsCount: z.number(),
  lookupsCount: z.number(),
});

export const followStatusSchema = z.object({
  isFollowing: z.boolean(),
  followersCount: z.number(),
  followingCount: z.number(),
});

export const toggleFollowSchema = z.object({
  isFollowing: z.boolean(),
  followersCount: z.number(),
});

const followUserSchema = z.object({
  id: z.string(),
  username: z.string().nullish(),
  displayUsername: z.string().nullish(),
  image: z.string().nullish(),
  bio: z.string().nullish(),
});

export const followListSchema = z.object({ name: z.string(), users: z.array(followUserSchema) });
export const currentUserProfileSchema = z.object({
  displayUsername: z.string().nullish(),
  bio: z.string().nullish(),
  image: z.string().nullish(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;
export type UserProfileStats = z.infer<typeof userProfileStatsSchema>;
export type FollowStatus = z.infer<typeof followStatusSchema>;
export type FollowUser = z.infer<typeof followUserSchema>;
