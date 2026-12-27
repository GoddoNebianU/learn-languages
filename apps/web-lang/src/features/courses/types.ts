import { z } from "zod";

const publicCourseSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  language: z.string(),
  learnerLanguage: z.string(),
  chapterCount: z.number(),
});

const chapterSchema = z.object({
  id: z.string(),
  courseId: z.string(),
  title: z.string(),
  sortOrder: z.number(),
});

export const chapterItemSchema = z.object({
  id: z.string(),
  chapterId: z.string(),
  courseId: z.string(),
  type: z.string(),
  title: z.string(),
  sortOrder: z.number(),
  content: z.unknown().nullable().optional(),
});

export const courseResponseSchema = z.object({ course: publicCourseSchema });
export const publicCourseListSchema = z.array(publicCourseSchema);
export const courseListResponseSchema = z.object({ courses: publicCourseListSchema });
export const chaptersResponseSchema = z.object({ chapters: z.array(chapterSchema) });
export const chapterItemsResponseSchema = z.object({ items: z.array(chapterItemSchema) });

export const enrollmentSchema = z.object({ enrolled: z.boolean() });

export const streakSchema = z.object({
  currentStreak: z.number(),
  longestStreak: z.number(),
});

export const courseProgressSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      completedAt: z.string().nullish(),
      lastViewedAt: z.string().nullish(),
    })
  ),
  totalItems: z.number(),
  completedItems: z.number(),
});

export const courseRatingSchema = z.object({
  average: z.number(),
  count: z.number(),
  ratings: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      rating: z.number(),
      review: z.string().nullish(),
      createdAt: z.string(),
      user: z.object({
        username: z.string().nullish(),
        displayUsername: z.string().nullish(),
      }),
    })
  ),
});

const courseCommentSchema = z.object({
  id: z.string(),
  content: z.string(),
  createdAt: z.string(),
  userId: z.string(),
  user: z.object({
    username: z.string().nullish(),
    displayUsername: z.string().nullish(),
    image: z.string().nullish(),
  }),
});

export const courseCommentListSchema = z.array(courseCommentSchema);

export type PublicCourse = z.infer<typeof publicCourseSchema>;
type Chapter = z.infer<typeof chapterSchema>;
type ChapterItem = z.infer<typeof chapterItemSchema>;
export type CourseRatingData = z.infer<typeof courseRatingSchema>;
export type CourseComment = z.infer<typeof courseCommentSchema>;
export type ChapterWithItems = Chapter & { items: ChapterItem[] };
