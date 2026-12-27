import { getDb } from "@/db";
import { getCurrentUserId } from "../../context";
import { requireActionUser } from "../../action-result";
import { logActivity } from "../../activity";
import { ACTIVITY_ACTIONS } from "../activity/activity-constants";
import { getCourse } from "./course-data";

export async function actionEnrollCourse(courseId: string) {
  const userId = requireActionUser();
  if (!getCourse(courseId))
    return { success: false, message: "Course not found" };
  const { count } = await getDb().courseEnrollment.createMany({
    data: [{ userId, courseId }],
    skipDuplicates: true,
  });
  if (!count) return { success: false, message: "Already enrolled" };
  await logActivity({
    userId,
    action: ACTIVITY_ACTIONS.COURSE.ENROLL,
    entityType: "course",
    entityId: courseId,
  });
  return { success: true, message: "Enrolled successfully" };
}

export async function actionUnenrollCourse(courseId: string) {
  const userId = requireActionUser();
  const { count } = await getDb().courseEnrollment.deleteMany({
    where: { userId, courseId },
  });
  if (!count) return { success: false, message: "Not enrolled" };
  await logActivity({
    userId,
    action: ACTIVITY_ACTIONS.COURSE.UNENROLL,
    entityType: "course",
    entityId: courseId,
  });
  return { success: true, message: "Unenrolled successfully" };
}

export async function actionGetEnrolledCourses() {
  const rows = await getDb().courseEnrollment.findMany({
    where: { userId: requireActionUser() },
    select: { courseId: true },
    orderBy: { createdAt: "desc" },
  });
  return {
    success: true,
    message: "OK",
    data: rows
      .map((row) => getCourse(row.courseId))
      .filter((course) => course !== null),
  };
}

export async function actionCheckEnrollment(courseId: string) {
  const userId = getCurrentUserId();
  const row =
    userId &&
    (await getDb().courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true },
    }));
  return { success: true, message: "OK", data: { enrolled: Boolean(row) } };
}
