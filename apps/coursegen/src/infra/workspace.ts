import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  lessonFileSchema,
  type LessonContent,
  type LessonFile,
} from "@lernu/course/lesson";
import { isValidRoster, type CharacterRoster } from "../core/roster";
import { syllabusSchema, type Syllabus } from "@lernu/course/syllabus";

export interface LessonRef {
  id: string;
  path: string;
}

function lessonFileName(lessonId: string): string {
  return `lessons/${lessonId}.json`;
}

export class CourseWorkspace {
  readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  get coursesDir(): string {
    return join(this.root, "courses");
  }

  courseDir(slug: string): string {
    return join(this.coursesDir, safeName(slug));
  }

  listCourses(): string[] {
    if (!existsSync(this.coursesDir)) return [];
    return readdirSync(this.coursesDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  }

  exists(slug: string): boolean {
    return existsSync(this.syllabusPath(slug));
  }

  // ---------- syllabus ----------

  syllabusPath(slug: string): string {
    return join(this.courseDir(slug), "syllabus.json");
  }

  readSyllabus(slug: string): Syllabus {
    const syllabus = syllabusSchema.parse(
      JSON.parse(readFileSync(this.syllabusPath(slug), "utf8")),
    );
    if (syllabus.id !== slug) throw new Error(`Mismatched course id: ${slug}`);
    return syllabus;
  }

  writeSyllabus(slug: string, syllabus: Syllabus): string {
    const dir = this.courseDir(slug);
    mkdirSync(join(dir, "lessons"), { recursive: true });
    const path = this.syllabusPath(slug);
    writeFileSync(
      path,
      JSON.stringify({ ...syllabus, id: slug }, null, 2) + "\n",
      "utf8",
    );
    return path;
  }

  // ---------- lessons ----------

  lessonPath(slug: string, lessonId: string): string {
    return join(this.courseDir(slug), lessonFileName(safeName(lessonId)));
  }

  readLesson(slug: string, lessonId: string): LessonFile | null {
    const path = this.lessonPath(slug, lessonId);
    if (!existsSync(path)) return null;
    try {
      const parsed = lessonFileSchema.safeParse(
        JSON.parse(readFileSync(path, "utf8")),
      );
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  isLessonValid(slug: string, lessonId: string): boolean {
    return this.readLesson(slug, lessonId) !== null;
  }

  writeLesson(slug: string, lessonId: string, lesson: LessonFile): void {
    this.writeLessonRaw(slug, lessonId, JSON.stringify(lesson, null, 2) + "\n");
  }

  writeLessonRaw(slug: string, lessonId: string, lessonJson: string): void {
    const path = this.lessonPath(slug, lessonId);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, lessonJson, "utf8");
  }

  /** 按 syllabus 教学顺序列出已存在的课时。 */
  listLessonsOrdered(slug: string): LessonRef[] {
    const syllabus = this.readSyllabus(slug);
    return syllabus.chapters
      .flatMap((ch) => ch.lessons.map((l) => l.id))
      .map((id) => ({ id, path: this.lessonPath(slug, id) }))
      .filter((ref) => existsSync(ref.path));
  }

  /** 分 section 合并写入:单个 section 可独立再生成,其余部分保持不动。 */
  updateLessonSection<K extends keyof LessonContent>(
    slug: string,
    lessonId: string,
    section: K,
    data: LessonContent[K],
  ): void {
    const current = this.readLesson(slug, lessonId);
    if (!current)
      throw new Error(`Missing or invalid lesson: ${slug}/${lessonId}`);
    this.writeLesson(slug, lessonId, { ...current, [section]: data });
  }

  // ---------- roster ----------

  rosterPath(slug: string): string {
    return join(this.courseDir(slug), "roster.json");
  }

  readRoster(slug: string): CharacterRoster | null {
    const path = this.rosterPath(slug);
    if (!existsSync(path)) return null;
    try {
      const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
      return isValidRoster(raw) ? raw : null;
    } catch {
      return null;
    }
  }

  writeRoster(slug: string, roster: CharacterRoster): void {
    writeFileSync(
      this.rosterPath(slug),
      JSON.stringify(roster, null, 2) + "\n",
      "utf8",
    );
  }

  // ---------- illustrations ----------

  illustrationsDir(slug: string): string {
    return join(this.courseDir(slug), "illustrations");
  }

  illustrationPath(slug: string, name: string): string {
    return join(this.illustrationsDir(slug), safeName(name));
  }

  writeIllustration(slug: string, name: string, png: Buffer): void {
    const path = this.illustrationPath(slug, name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, png);
  }

  listIllustrations(slug: string): string[] {
    const dir = this.illustrationsDir(slug);
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => f.endsWith(".png"));
  }
}

export function createWorkspace(rootDir: string): CourseWorkspace {
  return new CourseWorkspace(rootDir);
}

function safeName(name: string) {
  if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(name))
    throw new Error(`Invalid file name: ${name}`);
  return name;
}
