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
  actionMarkLesson,
} from "@/modules/languages/domains/course/course-progress-action";
import {
  actionCreateDeck,
  actionDeleteDeck,
  actionGetDeckById,
  actionGetDecksByUserId,
  actionGetMyDecks,
  actionToggleDeckFavorite,
  actionUpdateDeck,
  actionGetPublicDecks,
  actionReorderDecks,
  actionGetUserFavoriteDecks,
} from "@/modules/languages/domains/deck/deck-action";
import {
  actionGetFollowList,
  actionGetFollowStatus,
  actionToggleFollow,
} from "@/modules/languages/domains/follow/follow-action";
import { aiActions } from "../ai";
import type { ActionResult } from "../action-result";
export type ActionHandler = (body: unknown) => Promise<ActionResult<unknown>>;
const courseIdSchema = z.object({ courseId: z.string().min(1).max(100) });
const itemIdSchema = courseIdSchema.extend({ itemId: z.string().min(1) });
const commentIdSchema = z.object({ commentId: z.string().min(1) });
const apiKeyIdSchema = z.object({ id: z.string().min(1) });
const courseCommentsSchema = z.object({
  courseId: z.string().min(1),
  chapterItemId: z.string().min(1).optional(),
});
export const ACTION_HANDLERS: Record<string, ActionHandler> = {
  createApiKey: actionCreateApiKey,
  listApiKeys: actionListApiKeys,
  revokeApiKey: (b) => actionRevokeApiKey(validate(b, apiKeyIdSchema).id),

  getUserProfileByUsername: actionGetUserProfileByUsername,
  getUserProfileStats: actionGetUserProfileStats,
  deleteAccount: actionDeleteAccount,
  updateOwnProfile: actionUpdateOwnProfile,
  getCurrentUserProfile: actionGetCurrentUserProfile,

  createCard: actionCreateCard,
  updateCard: actionUpdateCard,
  deleteCard: actionDeleteCard,
  getCardsByDeckId: actionGetCardsByDeckId,
  getCardByWord: actionGetCardByWord,
  reorderCards: actionReorderCards,

  getCourseComments: (b) => {
    const dto = validate(b, courseCommentsSchema);
    return actionGetCourseComments(dto.courseId, dto.chapterItemId);
  },
  addComment: actionAddComment,
  deleteComment: (b) =>
    actionDeleteComment(validate(b, commentIdSchema).commentId),
  getCourseRating: (b) =>
    actionGetCourseRating(validate(b, courseIdSchema).courseId),
  submitRating: actionSubmitRating,

  enrollCourse: (b) => actionEnrollCourse(validate(b, courseIdSchema).courseId),
  unenrollCourse: (b) =>
    actionUnenrollCourse(validate(b, courseIdSchema).courseId),
  getEnrolledCourses: actionGetEnrolledCourses,
  checkEnrollment: (b) =>
    actionCheckEnrollment(validate(b, courseIdSchema).courseId),

  markLessonViewed: (b) =>
    actionMarkLesson(validate(b, itemIdSchema), "IN_PROGRESS"),
  markLessonCompleted: (b) =>
    actionMarkLesson(validate(b, itemIdSchema), "COMPLETED"),
  getCourseProgress: (b) =>
    actionGetCourseProgress(validate(b, courseIdSchema).courseId),
  getStreak: actionGetStreak,

  createDeck: actionCreateDeck,
  updateDeck: actionUpdateDeck,
  deleteDeck: actionDeleteDeck,
  getDeckById: actionGetDeckById,
  getDecksByUserId: actionGetDecksByUserId,
  getMyDecks: actionGetMyDecks,
  getPublicDecks: actionGetPublicDecks,
  reorderDecks: actionReorderDecks,
  toggleDeckFavorite: actionToggleDeckFavorite,
  getUserFavoriteDecks: actionGetUserFavoriteDecks,

  toggleFollow: actionToggleFollow,
  getFollowStatus: actionGetFollowStatus,
  getFollowList: actionGetFollowList,

  ...aiActions,
};

export function getActionHandler(name: string): ActionHandler | undefined {
  return Object.hasOwn(ACTION_HANDLERS, name)
    ? ACTION_HANDLERS[name]
    : undefined;
}

export function isActionFailureError(
  error: unknown,
): error is ExpectedError | AppError {
  return error instanceof ExpectedError || error instanceof AppError;
}
