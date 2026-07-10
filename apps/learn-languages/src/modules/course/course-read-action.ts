"use server";

import { createLogger } from "@/lib/logger";
import { UNKNOWN_ERROR_RESULT } from "@/lib/action-result";
import {
  getAllCourses,
  searchCourses,
} from "./course-data";
import type {
  ActionOutputGetPublicCourses,
  ActionOutputSearchPublicCourses,
} from "./course-action-dto";

const log = createLogger("course-read-action");

// @public
export async function actionGetPublicCourses(): Promise<ActionOutputGetPublicCourses> {
  try {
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
  } catch (e) {
    log.error("Failed to get public courses", { error: e });
    return UNKNOWN_ERROR_RESULT;
  }
}

// @public
export async function actionSearchPublicCourses(
  query: string
): Promise<ActionOutputSearchPublicCourses> {
  try {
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
  } catch (e) {
    log.error("Failed to search public courses", { error: e, query });
    return UNKNOWN_ERROR_RESULT;
  }
}
