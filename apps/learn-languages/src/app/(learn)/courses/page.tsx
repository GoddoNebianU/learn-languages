import type { Metadata } from "next";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { actionGetPublicCourses } from "@/modules/course/course-read-action";
import { CoursesClient } from "./CoursesClient";

export const metadata: Metadata = {
  title: "Courses | Learn Languages",
  description: "Browse and enroll in official language courses.",
};

export default async function CoursesPage() {
  const userId = await getCurrentUserId();
  const publicResult = await actionGetPublicCourses();
  const publicCourses = publicResult.success ? (publicResult.data ?? []) : [];

  return <CoursesClient initialPublicCourses={publicCourses} isLoggedIn={!!userId} />;
}
