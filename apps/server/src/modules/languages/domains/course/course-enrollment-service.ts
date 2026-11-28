import {
  repoCreateEnrollment,
  repoDeleteEnrollment,
  repoCheckEnrollment,
  repoGetEnrolledCourseIds,
} from "./course-enrollment-repository";

export async function serviceCreateEnrollment(
  userId: string,
  courseId: string,
): Promise<void> {
  await repoCreateEnrollment(userId, courseId);
}

export async function serviceDeleteEnrollment(
  userId: string,
  courseId: string,
): Promise<boolean> {
  return repoDeleteEnrollment(userId, courseId);
}

export async function serviceCheckEnrollment(
  userId: string,
  courseId: string,
): Promise<boolean> {
  return repoCheckEnrollment(userId, courseId);
}

export async function serviceGetEnrolledCourseIds(
  userId: string,
): Promise<string[]> {
  return repoGetEnrolledCourseIds(userId);
}
