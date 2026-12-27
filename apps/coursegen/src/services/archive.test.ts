import { expect, test, afterEach } from "bun:test";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { unzipSync, zipSync } from "fflate";

import { CourseWorkspace } from "../infra/workspace";
import { importCourse, packCourse } from "./archive";
import { generateLessons } from "./generate-lessons";

const temp: string[] = [];
function fresh() {
  const path = mkdtempSync(join(tmpdir(), "coursegen-"));
  temp.push(path);
  return new CourseWorkspace(path);
}
afterEach(() => {
  for (const dir of temp.splice(0))
    rmSync(dir, { recursive: true, force: true });
});
const source = new CourseWorkspace(join(import.meta.dir, "../../../.."));
test("ZIP round trip keeps the syllabus and lesson bytes, and rejects overwritten data", () => {
  const workspace = fresh();
  const path = packCourse(source, {
    course: "french",
    version: "1.0.0",
    outDir: workspace.root,
  });
  const dest = importCourse(workspace, path);
  expect(readFileSync(join(dest, "syllabus.json"))).toEqual(
    readFileSync(source.syllabusPath("french")),
  );
  expect(readFileSync(join(dest, "lessons/l01.json"))).toEqual(
    readFileSync(source.lessonPath("french", "l01")),
  );
  expect(() => importCourse(workspace, path)).toThrow("already exists");
  const files = unzipSync(readFileSync(path));
  files["lessons/l01.json"] = new Uint8Array([0]);
  writeFileSync(path, zipSync(files));
  expect(() => importCourse(fresh(), path)).toThrow("Checksum mismatch");
});
test("lesson generation retries invalid drafts, retains a valid draft and resumes", async () => {
  const workspace = fresh();
  const syllabus = source.readSyllabus("french");
  syllabus.chapters = syllabus.chapters.slice(0, 1);
  syllabus.chapters[0].lessons = syllabus.chapters[0].lessons.slice(0, 1);
  workspace.writeSyllabus("french", syllabus);
  const replies = [
    "invalid",
    JSON.stringify(source.readLesson("french", "l01")),
    "review",
    "invalid",
  ];
  const deps = {
    workspace,
    llm: {
      async call() {
        return { content: replies.shift() ?? "" };
      },
    },
  };
  const options = {
    course: "french",
    maxAttempts: 2,
    noFewShot: true,
    concurrency: 1,
  };
  expect(await generateLessons(deps, options)).toMatchObject([
    { attempts: 2, status: "ok", critiqueAccepted: false },
  ]);
  expect(await generateLessons(deps, options)).toEqual([]);
});
