import { prisma } from "@/modules/languages/db";
import { createLogger } from "@/modules/languages/logging";

const log = createLogger("course-enrollment-repository");

export async function repoCreateEnrollment(
  userId: string,
  courseId: string,
): Promise<void> {
  log.debug("Creating enrollment", { userId, courseId });
  await prisma.courseEnrollment.create({
    data: { userId, courseId },
  });
  log.info("Enrollment created", { userId, courseId });
}

export async function repoDeleteEnrollment(
  userId: string,
  courseId: string,
): Promise<boolean> {
  log.debug("Deleting enrollment", { userId, courseId });
  try {
    await prisma.courseEnrollment.delete({
      where: { userId_courseId: { userId, courseId } },
    });
    log.info("Enrollment deleted", { userId, courseId });
    return true;
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") {
      log.debug("Enrollment not found for deletion", { userId, courseId });
      return false;
    }
    throw error;
  }
}

export async function repoCheckEnrollment(
  userId: string,
  courseId: string,
): Promise<boolean> {
  const enrollment = await prisma.courseEnrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { id: true },
  });
  return !!enrollment;
}

export async function repoGetEnrolledCourseIds(
  userId: string,
): Promise<string[]> {
  log.debug("Getting enrolled course IDs", { userId });
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { courseId: true },
    take: 200,
  });
  return enrollments.map((e) => e.courseId);
}
