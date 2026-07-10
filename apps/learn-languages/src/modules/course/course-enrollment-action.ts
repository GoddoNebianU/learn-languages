"use server";

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { ValidateError } from "@/lib/errors";
import { UNAUTHORIZED_RESULT, UNKNOWN_ERROR_RESULT } from "@/lib/action-result";
import { createLogger } from "@/lib/logger";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import {
  ActionInputEnrollCourse,
  ActionInputUnenrollCourse,
  ActionOutputEnrollCourse,
  ActionOutputUnenrollCourse,
  ActionOutputGetEnrolledCourses,
  ActionOutputCheckEnrollment,
  validateActionInputEnrollCourse,
  validateActionInputUnenrollCourse,
} from "./course-action-dto";
import {
  repoCreateEnrollment,
  repoDeleteEnrollment,
  repoCheckEnrollment,
  repoGetEnrolledCourseIds,
} from "./course-enrollment-repository";
import { getCourse } from "./course-data";

const log = createLogger("course-enrollment-action");

export async function actionEnrollCourse(
  input: ActionInputEnrollCourse
): Promise<ActionOutputEnrollCourse> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const validatedInput = validateActionInputEnrollCourse(input);

    const course = getCourse(validatedInput.courseId);
    if (!course) return { success: false, message: "Course not found" };

    const alreadyEnrolled = await repoCheckEnrollment(userId, validatedInput.courseId);
    if (alreadyEnrolled) return { success: false, message: "Already enrolled" };

    await repoCreateEnrollment(userId, validatedInput.courseId);
    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.COURSE.ENROLL,
      entityType: "course",
      entityId: validatedInput.courseId,
    });

    return { success: true, message: "Enrolled successfully" };
  } catch (e) {
    if (e instanceof ValidateError) return { success: false, message: e.message };
    log.error("Failed to enroll", { error: e });
    return UNKNOWN_ERROR_RESULT;
  }
}

export async function actionUnenrollCourse(
  input: ActionInputUnenrollCourse
): Promise<ActionOutputUnenrollCourse> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const validatedInput = validateActionInputUnenrollCourse(input);

    const deleted = await repoDeleteEnrollment(userId, validatedInput.courseId);
    if (!deleted) return { success: false, message: "Not enrolled" };

    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.COURSE.UNENROLL,
      entityType: "course",
      entityId: validatedInput.courseId,
    });

    return { success: true, message: "Unenrolled successfully" };
  } catch (e) {
    if (e instanceof ValidateError) return { success: false, message: e.message };
    log.error("Failed to unenroll", { error: e });
    return UNKNOWN_ERROR_RESULT;
  }
}

export async function actionGetEnrolledCourses(): Promise<ActionOutputGetEnrolledCourses> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return UNAUTHORIZED_RESULT;

    const courseIds = await repoGetEnrolledCourseIds(userId);
    const courses = courseIds
      .map((id) => getCourse(id))
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        language: c.language,
        learnerLanguage: c.learnerLanguage,
        chapterCount: c.chapterCount,
      }));

    return { success: true, message: "OK", data: courses };
  } catch (e) {
    log.error("Failed to get enrolled courses", { error: e });
    return UNKNOWN_ERROR_RESULT;
  }
}

export async function actionCheckEnrollment(
  courseId: string
): Promise<ActionOutputCheckEnrollment> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: true, message: "Not logged in", data: { enrolled: false } };
    }
    const enrolled = await repoCheckEnrollment(userId, courseId);
    return { success: true, message: "OK", data: { enrolled } };
  } catch (e) {
    log.error("Failed to check enrollment", { error: e });
    return UNKNOWN_ERROR_RESULT;
  }
}
