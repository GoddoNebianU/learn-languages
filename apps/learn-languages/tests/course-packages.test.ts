/**
 * 课程包门禁测试:提交进仓库的 course-packages/*.zip 必须通过契约校验,
 * 且每个课时能被本仓库运行时的 zod schema 解析——同时锁住
 * "契约(JSON Schema)⇄ 运行时校验(zod)"两侧不漂移。
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import {
  listPackageZips,
  readCoursePackage,
  SUPPORTED_SCHEMA_VERSION,
} from "../scripts/courses/lib/course-package";
import { lessonContentSchema } from "@/modules/course/course-content-schemas";

const PACKAGES_DIR = resolve(process.cwd(), "course-packages");

describe("committed course packages", () => {
  const zips = listPackageZips(PACKAGES_DIR);

  it("has at least one package", () => {
    expect(zips.length).toBeGreaterThan(0);
  });

  for (const zipPath of zips) {
    const name = zipPath.split("/").pop() ?? zipPath;

    describe(name, () => {
      const pkg = readCoursePackage(zipPath);

      it("declares the supported contract version", () => {
        expect(pkg.manifest.schemaVersion).toBe(SUPPORTED_SCHEMA_VERSION);
      });

      it("ships a syllabus and at least one lesson", () => {
        expect(pkg.files.has(pkg.manifest.assets.syllabus)).toBe(true);
        const lessonFiles = [...pkg.files.keys()].filter((f) => /^lessons\/.+\.json$/.test(f));
        expect(lessonFiles.length).toBeGreaterThan(0);
      });

      it("declared lessons all parse with the runtime zod schema", () => {
        for (const chapter of pkg.manifest.chapters) {
          for (const lesson of chapter.lessons) {
            const raw = JSON.parse(
              new TextDecoder().decode(pkg.files.get(lesson.file) ?? new Uint8Array())
            );
            const parsed = lessonContentSchema.safeParse(raw);
            expect(parsed.success, `${lesson.file} must satisfy lessonContentSchema`).toBe(true);
          }
        }
      });

      it("manifest lesson files match checksummed lesson payloads", () => {
        const declared = new Set(
          pkg.manifest.chapters.flatMap((c) => c.lessons.map((l) => l.file))
        );
        const onDisk = new Set([...pkg.files.keys()].filter((f) => f.startsWith("lessons/")));
        expect([...declared].sort()).toEqual([...onDisk].sort());
      });
    });
  }
});
