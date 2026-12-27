import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { lessonFileSchema } from "@lernu/course/lesson";
import { syllabusSchema } from "@lernu/course/syllabus";
import { isValidRoster } from "../core/roster";
import type { CourseWorkspace } from "../infra/workspace";

const versionSchema = z.string().regex(/^\d+\.\d+\.\d+$/);
const manifest = z.strictObject({
  format: z.literal(2),
  version: versionSchema,
  files: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
});
type Files = Record<string, Uint8Array>;
const digest = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

function validate(files: Files) {
  const read = (name: string) => {
    const data = files[name];
    if (!data) throw new Error(`Missing ${name}`);
    return JSON.parse(strFromU8(data));
  };
  const syllabus = syllabusSchema.parse(read("syllabus.json"));
  const allowed = new Set(["syllabus.json", "roster.json"]);
  if (files["roster.json"] && !isValidRoster(read("roster.json")))
    throw new Error("Invalid roster");
  for (const { lessons } of syllabus.chapters)
    for (const { id } of lessons) {
      const name = `lessons/${id}.json`;
      if (!/^[-a-zA-Z0-9_]+$/.test(id) || allowed.has(name))
        throw new Error(`Invalid lesson ID: ${id}`);
      lessonFileSchema.parse(read(name));
      allowed.add(name);
      for (const target of ["dialogue", "article"])
        allowed.add(`illustrations/${id}-${target}.png`);
    }
  for (const name of Object.keys(files))
    if (!allowed.has(name)) throw new Error(`Unexpected entry: ${name}`);
  return syllabus.id;
}

export function packCourse(
  workspace: CourseWorkspace,
  opts: { course: string; version: string; outDir: string },
) {
  const { course, outDir } = opts;
  const version = versionSchema.parse(opts.version);
  const files: Files = {
    "syllabus.json": readFileSync(workspace.syllabusPath(course)),
  };
  for (const ref of workspace.listLessonsOrdered(course))
    files[`lessons/${ref.id}.json`] = readFileSync(ref.path);
  if (existsSync(workspace.rosterPath(course)))
    files["roster.json"] = readFileSync(workspace.rosterPath(course));
  for (const file of workspace.listIllustrations(course))
    files[`illustrations/${file}`] = readFileSync(
      workspace.illustrationPath(course, file),
    );
  validate(files);
  const checksums = Object.fromEntries(
    Object.entries(files).map(([name, data]) => [name, digest(data)]),
  );
  files["course.json"] = strToU8(
    JSON.stringify({ format: 2, version, files: checksums }),
  );
  mkdirSync(outDir, { recursive: true });
  const path = join(outDir, `${course}@${version}.zip`);
  writeFileSync(path, zipSync(files));
  return path;
}

export function importCourse(workspace: CourseWorkspace, from: string) {
  let size = 0;
  const files = unzipSync(readFileSync(from), {
    filter: (entry) => {
      size += entry.originalSize;
      if (size > 512 * 1024 * 1024)
        throw new Error("Course archive exceeds 512 MiB");
      return true;
    },
  });
  const { files: checksums } = manifest.parse(
    JSON.parse(strFromU8(files["course.json"])),
  );
  delete files["course.json"];
  if (Object.keys(files).length !== Object.keys(checksums).length)
    throw new Error("File count mismatch");
  for (const [name, data] of Object.entries(files)) {
    if (checksums[name] !== digest(data))
      throw new Error(`Checksum mismatch: ${name}`);
  }
  const slug = validate(files);
  const dest = workspace.courseDir(slug);
  if (existsSync(dest)) throw new Error(`Course already exists: ${dest}`);
  mkdirSync(workspace.coursesDir, { recursive: true });
  const temp = mkdtempSync(join(workspace.coursesDir, ".import-"));
  try {
    for (const [name, data] of Object.entries(files)) {
      const path = join(temp, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    }
    renameSync(temp, dest);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return dest;
}
