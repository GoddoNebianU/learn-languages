import {
  UNKNOWN_ERROR_RESULT,
  withActionErrorHandling,
} from "@/modules/languages/action-result";
import { getAllCourses, searchCourses } from "./course-data";
import type {
  ActionOutputGetPublicCourses,
  ActionOutputSearchPublicCourses,
} from "./course-action-dto";

// @public
export async function actionGetPublicCourses(): Promise<ActionOutputGetPublicCourses> {
  return withActionErrorHandling(
    async () => {
      const courses = getAllCourses();
      return {
        success: true,
        message: "OK",
        data: courses.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          language: c.language,
          learnerLanguage: c.learnerLanguage,
          chapterCount: c.chapterCount,
        })),
      };
    },
    "Failed to get public courses",
    UNKNOWN_ERROR_RESULT.message,
  );
}

// @public
export async function actionSearchPublicCourses(
  query: string,
): Promise<ActionOutputSearchPublicCourses> {
  return withActionErrorHandling(
    async () => {
      const courses = searchCourses(query);
      return {
        success: true,
        message: "OK",
        data: courses.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          language: c.language,
          learnerLanguage: c.learnerLanguage,
          chapterCount: c.chapterCount,
        })),
      };
    },
    "Failed to search public courses",
    UNKNOWN_ERROR_RESULT.message,
  );
}
