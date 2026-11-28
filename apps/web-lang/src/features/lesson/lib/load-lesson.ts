/**
 * Fetch + validate a course lesson for the reader.
 *
 * The API returns untrusted JSON. A missing course redirects to `/courses`,
 * a missing item redirects to the course detail page (matching the old Next.js
 * page). Any other transport failure is thrown so the page can show a retry.
 */
import { ApiError, fetchCourse, fetchLessonItem } from "@/lib/api";
import { courseResponseSchema, type PublicCourse } from "@/features/courses/types";
import {
  lessonContentSchema,
  lessonItemResponseSchema,
  type LessonItem,
} from "@/features/lesson/types";

export type LessonLoadResult =
  | { kind: "lesson"; course: PublicCourse; lesson: LessonItem }
  | { kind: "course-missing" }
  | { kind: "item-missing" };

export async function loadLesson(courseId: string, itemId: string): Promise<LessonLoadResult> {
  let coursePayload: unknown;
  try {
    coursePayload = await fetchCourse(courseId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { kind: "course-missing" };
    throw error;
  }

  const courseParsed = courseResponseSchema.safeParse(coursePayload);
  if (!courseParsed.success) return { kind: "course-missing" };

  let itemPayload: unknown;
  try {
    itemPayload = await fetchLessonItem(courseId, itemId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { kind: "item-missing" };
    throw error;
  }

  const itemParsed = lessonItemResponseSchema.safeParse(itemPayload);
  if (!itemParsed.success) return { kind: "item-missing" };

  const contentParsed = lessonContentSchema.safeParse(itemParsed.data.item.content);

  return {
    kind: "lesson",
    course: courseParsed.data.course,
    lesson: {
      ...itemParsed.data.item,
      content: contentParsed.success ? contentParsed.data : {},
    },
  };
}
