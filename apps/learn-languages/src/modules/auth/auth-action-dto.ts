import z from "zod";
import { generateValidator } from "@/utils/validate";
import {
  LENGTH_MAX_USERNAME,
  LENGTH_MIN_USERNAME,
  LENGTH_MAX_DISPLAY_NAME,
  LENGTH_MAX_BIO,
  LENGTH_MAX_IMAGE_URL,
} from "@/shared/constants/constant";

const schemaActionInputGetUserProfileByUsername = z.object({
  username: z.string().min(LENGTH_MIN_USERNAME).max(LENGTH_MAX_USERNAME),
});

export type ActionInputGetUserProfileByUsername = z.infer<
  typeof schemaActionInputGetUserProfileByUsername
>;

export const validateActionInputGetUserProfileByUsername = generateValidator(
  schemaActionInputGetUserProfileByUsername
);

const schemaActionInputGetUserProfileStats = z.object({
  userId: z.string().min(1),
});

export type ActionInputGetUserProfileStats = z.infer<
  typeof schemaActionInputGetUserProfileStats
>;

export const validateActionInputGetUserProfileStats = generateValidator(
  schemaActionInputGetUserProfileStats
);

export type ActionOutputUserProfile = {
  success: boolean;
  message: string;
  data?: {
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
  };
};

export type ActionOutputUserProfileStats = {
  success: boolean;
  message: string;
  data?: {
    enrolledCoursesCount: number;
    completedLessonsCount: number;
    translationsCount: number;
    lookupsCount: number;
  };
};

export type ActionOutputDeleteAccount = {
  success: boolean;
  message: string;
};

const schemaActionInputUpdateOwnProfile = z.object({
  displayUsername: z.string().max(LENGTH_MAX_DISPLAY_NAME).trim().nullish(),
  bio: z.string().max(LENGTH_MAX_BIO).trim().nullish(),
  image: z.string().max(LENGTH_MAX_IMAGE_URL).trim().nullish(),
});

export type ActionInputUpdateOwnProfile = z.infer<
  typeof schemaActionInputUpdateOwnProfile
>;

export const validateActionInputUpdateOwnProfile = generateValidator(
  schemaActionInputUpdateOwnProfile
);

export type ActionOutputUpdateOwnProfile = {
  success: boolean;
  message: string;
};

export type ActionOutputGetCurrentUserProfile = {
  success: boolean;
  message: string;
  data?: {
    displayUsername: string | null;
    bio: string | null;
    image: string | null;
  };
};
