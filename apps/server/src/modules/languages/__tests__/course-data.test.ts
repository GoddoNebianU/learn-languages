import { readdirSync } from "node:fs";
import { coursesDir } from "@/paths";
import { describe, expect, it } from "bun:test";
import {
  getAllCourses,
  getChapterItem,
  getChapterItems,
  getChapters,
  getCourse,
  searchCourses,
} from "../domains/course/course-data";

describe("course data loader", () => {
  it("loads every course from the shared directory", () => {
    const courses = getAllCourses();
    expect(courses.map((c) => c.id).sort()).toEqual(
      readdirSync(coursesDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .sort(),
    );
    expect(courses.map((c) => c.id)).toContain("french");
  });

  it("parses a course summary and its chapters", () => {
    const course = getCourse("french");
    expect(course).not.toBeNull();
    expect(course?.title.length).toBeGreaterThan(0);
    expect(course?.chapterCount).toBeGreaterThan(0);

    const chapters = getChapters("french");
    expect(chapters.length).toBeGreaterThan(0);
    expect(chapters[0]?.courseId).toBe("french");
  });

  it("parses a lesson content sample", () => {
    const chapters = getChapters("french");
    const chapter = chapters[0];
    expect(chapter).toBeDefined();
    if (!chapter) return;

    const items = getChapterItems("french", chapter.id);
    const item = items[0];
    expect(item).toBeDefined();
    if (!item) return;

    const detail = getChapterItem("french", item.id);
    expect(detail).not.toBeNull();
    expect(detail?.content).toBeDefined();
  });

  it("searches courses by title or description", () => {
    const results = searchCourses("法语");
    expect(results.some((c) => c.id === "french")).toBe(true);
  });
});

it("loads every declared lesson with stable, unique identifiers", () => {
  for (const course of getAllCourses()) {
    const ids = new Set<string>();
    for (const chapter of getChapters(course.id)) {
      for (const item of getChapterItems(course.id, chapter.id)) {
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
        expect(getChapterItem(course.id, item.id)?.title).toBe(item.title);
      }
    }
    expect(ids.size).toBeGreaterThan(0);
  }
});
