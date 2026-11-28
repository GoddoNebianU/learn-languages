import { getCurrentUserId } from "@/modules/languages/context";
import {
  withActionErrorHandling,
  requireActionUser,
} from "@/modules/languages/action-result";
import { logActivity } from "@/modules/languages/activity";
import { ACTIVITY_ACTIONS } from "@/modules/languages/domains/activity/activity-constants";
import {
  type ActionInputEnrollCourse,
  type ActionInputUnenrollCourse,
  type ActionOutputEnrollCourse,
  type ActionOutputUnenrollCourse,
  type ActionOutputGetEnrolledCourses,
  type ActionOutputCheckEnrollment,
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

export async function actionEnrollCourse(
  input: ActionInputEnrollCourse,
): Promise<ActionOutputEnrollCourse> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;

    const validatedInput = validateActionInputEnrollCourse(input);

    const course = getCourse(validatedInput.courseId);
    if (!course) return { success: false, message: "Course not found" };

    const alreadyEnrolled = await repoCheckEnrollment(
      userId,
      validatedInput.courseId,
    );
    if (alreadyEnrolled) return { success: false, message: "Already enrolled" };

    await repoCreateEnrollment(userId, validatedInput.courseId);
    await logActivity({
      userId,
      action: ACTIVITY_ACTIONS.COURSE.ENROLL,
      entityType: "course",
      entityId: validatedInput.courseId,
    });

    return { success: true, message: "Enrolled successfully" };
  }, "Failed to enroll");
}

export async function actionUnenrollCourse(
  input: ActionInputUnenrollCourse,
): Promise<ActionOutputUnenrollCourse> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;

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
  }, "Failed to unenroll");
}

export async function actionGetEnrolledCourses(): Promise<ActionOutputGetEnrolledCourses> {
  return withActionErrorHandling(async () => {
    const userId = await requireActionUser();
    if (typeof userId !== "string") return userId;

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
  }, "Failed to get enrolled courses");
}

export async function actionCheckEnrollment(
  courseId: string,
): Promise<ActionOutputCheckEnrollment> {
  return withActionErrorHandling(async () => {
    const userId = await getCurrentUserId();
    if (!userId) {
      return {
        success: true,
        message: "Not logged in",
        data: { enrolled: false },
      };
    }
    const enrolled = await repoCheckEnrollment(userId, courseId);
    return { success: true, message: "OK", data: { enrolled } };
  }, "Failed to check enrollment");
}
