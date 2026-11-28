import { z } from "zod";
import { validate } from "@/modules/languages/validate";
import { AppError, ExpectedError } from "@/lib/errors";

import {
  actionCreateApiKey,
  actionListApiKeys,
  actionRevokeApiKey,
} from "@/modules/languages/domains/api-key/api-key-action";
import {
  actionDeleteAccount,
  actionGetCurrentUserProfile,
  actionGetUserProfileByUsername,
  actionGetUserProfileStats,
  actionUpdateOwnProfile,
} from "@/modules/languages/domains/auth/auth-action";
import {
  actionCreateCard,
  actionDeleteCard,
  actionGetCardByWord,
  actionGetCardHash,
  actionGetCardsByDeckId,
  actionReorderCards,
  actionUpdateCard,
} from "@/modules/languages/domains/card/card-action";
import {
  actionAddComment,
  actionDeleteComment,
  actionGetCourseComments,
  actionGetCourseRating,
  actionSubmitRating,
} from "@/modules/languages/domains/course/course-community-action";
import {
  actionCheckEnrollment,
  actionEnrollCourse,
  actionGetEnrolledCourses,
  actionUnenrollCourse,
} from "@/modules/languages/domains/course/course-enrollment-action";
import {
  actionGetCourseProgress,
  actionGetStreak,
  actionMarkLessonCompleted,
  actionMarkLessonViewed,
} from "@/modules/languages/domains/course/course-progress-action";
import {
  actionGetPublicCourses,
  actionSearchPublicCourses,
} from "@/modules/languages/domains/course/course-read-action";
import {
  actionCreateDeck,
  actionDeleteDeck,
  actionGetDeckById,
  actionGetDecksByUserId,
  actionGetMyDecks,
  actionGetPublicDeckById,
  actionGetPublicDecks,
  actionReorderDecks,
  actionSearchPublicDecks,
  actionUpdateDeck,
} from "@/modules/languages/domains/deck/deck-action";
import {
  actionCheckDeckFavorite,
  actionCheckDeckFavorites,
  actionGetUserFavoriteDecks,
  actionToggleDeckFavorite,
} from "@/modules/languages/domains/deck/deck-favorite-action";
import { actionLookUpDictionary } from "@/modules/languages/domains/dictionary/dictionary-action";
import {
  actionGetFollowers,
  actionGetFollowing,
  actionGetFollowStatus,
  actionToggleFollow,
} from "@/modules/languages/domains/follow/follow-action";
import { actionGetUsage } from "@/modules/languages/domains/rate-limit/rate-limit-action";
import {
  actionTranslateText,
  genIPA,
  genLanguage,
} from "@/modules/languages/domains/translator/translator-action";
import { synthesizeTts } from "@/modules/languages/domains/translator/tts-action";

import type { ActionInputCreateDeck } from "@/modules/languages/domains/deck/deck-action-dto";
import type {
  ActionInputDeleteDeck,
  ActionInputGetDeckById,
  ActionInputGetDecksByUserId,
  ActionInputGetPublicDeckById,
  ActionInputGetPublicDecks,
  ActionInputSearchPublicDecks,
  ActionInputToggleDeckFavorite,
  ActionInputCheckDeckFavorite,
  ActionInputCheckDeckFavorites,
  ActionInputUpdateDeck,
} from "@/modules/languages/domains/deck/deck-action-dto";
import type {
  ActionInputEnrollCourse,
  ActionInputUnenrollCourse,
} from "@/modules/languages/domains/course/course-action-dto";
import type {
  ActionInputGetUserProfileByUsername,
  ActionInputGetUserProfileStats,
  ActionInputUpdateOwnProfile,
} from "@/modules/languages/domains/auth/auth-action-dto";

export type ActionHandler = (body: unknown) => Promise<unknown>;

function input<T>(body: unknown): T {
  return body as T;
}

const courseIdSchema = z.object({ courseId: z.string().min(1) });
const itemIdSchema = z.object({ itemId: z.string().min(1) });
const commentIdSchema = z.object({ commentId: z.string().min(1) });
const apiKeyIdSchema = z.object({ id: z.string().min(1) });
const courseCommentsSchema = z.object({
  courseId: z.string().min(1),
  chapterItemId: z.string().min(1).optional(),
});
const querySchema = z.object({ query: z.string().min(1) });
const textSchema = z.object({
  text: z.string().min(1),
  forceRefresh: z.boolean().optional(),
});
const ttsSchema = z.object({
  text: z.string().min(1),
  voice: z.enum(["male", "female"]).optional(),
  forceRefresh: z.boolean().optional(),
});

/**
 * 旧 server action 名称 → 处理器。名称是旧导出名去掉 `action` 前缀；
 * 位置参数型 action 的 JSON body 使用具名字段（见各 zod schema）。
 */
export const ACTION_HANDLERS: Record<string, ActionHandler> = {
  createApiKey: (b) => actionCreateApiKey(b),
  listApiKeys: () => actionListApiKeys(),
  revokeApiKey: (b) => actionRevokeApiKey(validate(b, apiKeyIdSchema).id),

  getUserProfileByUsername: (b) =>
    actionGetUserProfileByUsername(
      input<ActionInputGetUserProfileByUsername>(b),
    ),
  getUserProfileStats: (b) =>
    actionGetUserProfileStats(input<ActionInputGetUserProfileStats>(b)),
  deleteAccount: () => actionDeleteAccount(),
  updateOwnProfile: (b) =>
    actionUpdateOwnProfile(input<ActionInputUpdateOwnProfile>(b)),
  getCurrentUserProfile: () => actionGetCurrentUserProfile(),

  createCard: (b) => actionCreateCard(b),
  updateCard: (b) => actionUpdateCard(b),
  deleteCard: (b) => actionDeleteCard(b),
  getCardsByDeckId: (b) => actionGetCardsByDeckId(b),
  getCardByWord: (b) => actionGetCardByWord(b),
  getCardHash: (b) => actionGetCardHash(b),
  reorderCards: (b) => actionReorderCards(b),

  getCourseComments: (b) => {
    const dto = validate(b, courseCommentsSchema);
    return actionGetCourseComments(dto.courseId, dto.chapterItemId);
  },
  addComment: (b) =>
    actionAddComment(
      input<{ courseId: string; content: string; chapterItemId?: string }>(b),
    ),
  deleteComment: (b) =>
    actionDeleteComment(validate(b, commentIdSchema).commentId),
  getCourseRating: (b) =>
    actionGetCourseRating(validate(b, courseIdSchema).courseId),
  submitRating: (b) =>
    actionSubmitRating(
      input<{ courseId: string; rating: number; review?: string }>(b),
    ),

  enrollCourse: (b) => actionEnrollCourse(input<ActionInputEnrollCourse>(b)),
  unenrollCourse: (b) =>
    actionUnenrollCourse(input<ActionInputUnenrollCourse>(b)),
  getEnrolledCourses: () => actionGetEnrolledCourses(),
  checkEnrollment: (b) =>
    actionCheckEnrollment(validate(b, courseIdSchema).courseId),

  markLessonViewed: (b) =>
    actionMarkLessonViewed(validate(b, itemIdSchema).itemId),
  markLessonCompleted: (b) =>
    actionMarkLessonCompleted(validate(b, itemIdSchema).itemId),
  getCourseProgress: (b) =>
    actionGetCourseProgress(validate(b, courseIdSchema).courseId),
  getStreak: () => actionGetStreak(),

  getPublicCourses: () => actionGetPublicCourses(),
  searchPublicCourses: (b) =>
    actionSearchPublicCourses(validate(b, querySchema).query),

  createDeck: (b) => actionCreateDeck(input<ActionInputCreateDeck>(b)),
  updateDeck: (b) => actionUpdateDeck(input<ActionInputUpdateDeck>(b)),
  deleteDeck: (b) => actionDeleteDeck(input<ActionInputDeleteDeck>(b)),
  getDeckById: (b) => actionGetDeckById(input<ActionInputGetDeckById>(b)),
  getDecksByUserId: (b) =>
    actionGetDecksByUserId(input<ActionInputGetDecksByUserId>(b)),
  getMyDecks: () => actionGetMyDecks(),
  getPublicDecks: (b) =>
    actionGetPublicDecks(input<ActionInputGetPublicDecks>(b ?? {})),
  getPublicDeckById: (b) =>
    actionGetPublicDeckById(input<ActionInputGetPublicDeckById>(b)),
  searchPublicDecks: (b) =>
    actionSearchPublicDecks(input<ActionInputSearchPublicDecks>(b)),
  reorderDecks: (b) => actionReorderDecks(b),

  toggleDeckFavorite: (b) =>
    actionToggleDeckFavorite(input<ActionInputToggleDeckFavorite>(b)),
  checkDeckFavorite: (b) =>
    actionCheckDeckFavorite(input<ActionInputCheckDeckFavorite>(b)),
  checkDeckFavorites: (b) =>
    actionCheckDeckFavorites(input<ActionInputCheckDeckFavorites>(b)),
  getUserFavoriteDecks: () => actionGetUserFavoriteDecks(),

  lookUpDictionary: (b) => actionLookUpDictionary(b),

  toggleFollow: (b) => actionToggleFollow(b),
  getFollowStatus: (b) => actionGetFollowStatus(b),
  getFollowers: (b) => actionGetFollowers(b),
  getFollowing: (b) => actionGetFollowing(b),

  getUsage: () => actionGetUsage(),

  translateText: (b) => actionTranslateText(b),
  genIPA: (b) => genIPA(validate(b, textSchema).text),
  genLanguage: (b) => genLanguage(validate(b, textSchema).text),
  synthesizeTts: (b) => {
    const dto = validate(b, ttsSchema);
    return synthesizeTts(dto.text, dto.voice, dto.forceRefresh);
  },
};

export function getActionHandler(name: string): ActionHandler | undefined {
  return ACTION_HANDLERS[name];
}

export function isActionFailureError(
  error: unknown,
): error is ExpectedError | AppError {
  return error instanceof ExpectedError || error instanceof AppError;
}
