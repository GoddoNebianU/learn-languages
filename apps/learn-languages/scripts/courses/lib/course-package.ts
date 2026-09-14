/**
 * 课程包(course package)读取与解包 —— 编译期数据装载的核心库。
 *
 * 课程包 zip 由独立仓库 course-generator 产出(见其 README),布局:
 *
 *   course.json                    manifest(契约 + 文件清单 + sha256)
 *   syllabus.json                  教学大纲(再生成的权威输入)
 *   lessons/{lessonId}.json        课时内容
 *   roster.json                    角色名册(可选,再生成资产)
 *   illustrations/{file}.png       插图
 *
 * 解包映射(消费端布局,运行时 course-data.ts 只认这个布局):
 *   lessons/*.json      → src/data/courses/{slug}/{basename}   (拍平:运行时
 *                          loader 拒绝含 "/" 的 file 引用)
 *   syllabus/roster     → src/data/courses/{slug}/ 原样
 *   meta.json           → 从 manifest.chapters 派生(课时文件名 = basename)
 *   illustrations/*.png → public/courses/{slug}/illustrations/
 *
 * 两仓唯一耦合点是 contracts/course-package.schema.json(双仓字节一致的
 * vendored 副本);schemaVersion 不匹配立即失败。
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020";
import addFormats from "ajv-formats";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

/** 本仓库消费端实现的契约版本(与 vendored schema 同步演进)。 */
export const SUPPORTED_SCHEMA_VERSION = "1.0.0";

export const CONTRACT_PATH = join(
  __dirname,
  "..",
  "..",
  "..",
  "contracts",
  "course-package.schema.json"
);

export interface Manifest {
  schemaVersion: string;
  packageVersion: string;
  generator: string;
  generatedAt: string;
  course: {
    id: string;
    title: string;
    description: string;
    language: string;
    learnerLanguage: string;
  };
  chapters: Array<{
    id: string;
    title: string;
    lessons: Array<{ id: string; title: string; file: string }>;
  }>;
  assets: {
    syllabus: string;
    roster?: string;
    illustrations: Array<{ file: string; lessonId: string; target: string }>;
  };
  checksums: Record<string, string>;
}

export interface CoursePackage {
  zipPath: string;
  manifest: Manifest;
  files: Map<string, Buffer>;
}

export function listPackageZips(packagesDir: string): string[] {
  if (!existsSync(packagesDir)) return [];
  return readdirSync(packagesDir)
    .filter((f) => f.endsWith(".zip"))
    .map((f) => join(packagesDir, f))
    .sort();
}

/**
 * 读取并校验课程包:条目路径安全 → manifest 契约校验 → schemaVersion →
 * 逐文件 sha256。任何一项失败抛错(编译期失败即门禁)。
 */
export function readCoursePackage(zipPath: string): CoursePackage {
  const files = extract(zipPath);
  const manifest = JSON.parse(textOf(files, "course.json")) as Manifest;

  const validate = manifestValidator();
  if (!validate(manifest)) {
    const details = (validate.errors ?? [])
      .slice(0, 5)
      .map((e) => `${e.instancePath || "<root>"} ${e.message}`)
      .join("; ");
    throw new Error(`${zipPath}: manifest 违反契约 — ${details}`);
  }
  if (manifest.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    throw new Error(
      `${zipPath}: schemaVersion ${manifest.schemaVersion} 不被支持(本仓库实现 ${SUPPORTED_SCHEMA_VERSION})。` +
        `同步双仓 contracts/course-package.schema.json 后重新打包。`
    );
  }
  verifyChecksums(zipPath, manifest, files);
  return { zipPath, manifest, files };
}

export interface UnpackSummary {
  slug: string;
  version: string;
  lessons: number;
  illustrations: number;
  roster: boolean;
}

/** 把课程包解包到消费端布局(全量替换目标目录,幂等)。 */
export function unpackCourse(appRoot: string, pkg: CoursePackage): UnpackSummary {
  const { manifest, files } = pkg;
  const slug = manifest.course.id;
  const courseDir = join(appRoot, "src", "data", "courses", slug);
  const illustrationsDir = join(appRoot, "public", "courses", slug, "illustrations");

  rmSync(courseDir, { recursive: true, force: true });
  rmSync(join(appRoot, "public", "courses", slug), { recursive: true, force: true });
  mkdirSync(join(courseDir), { recursive: true });

  writeFileSync(join(courseDir, "syllabus.json"), requireFile(files, manifest.assets.syllabus));

  let lessons = 0;
  const metaChapters = manifest.chapters.map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    lessons: chapter.lessons.map((lesson) => {
      writeFileSync(join(courseDir, basename(lesson.file)), requireFile(files, lesson.file));
      lessons++;
      return { id: lesson.id, file: basename(lesson.file) };
    }),
  }));
  writeFileSync(
    join(courseDir, "meta.json"),
    JSON.stringify({ id: slug, course: manifest.course, chapters: metaChapters }, null, 2) + "\n"
  );

  let roster = false;
  if (manifest.assets.roster && files.has(manifest.assets.roster)) {
    writeFileSync(
      join(courseDir, basename(manifest.assets.roster)),
      requireFile(files, manifest.assets.roster)
    );
    roster = true;
  }

  let illustrations = 0;
  if (manifest.assets.illustrations.length > 0) {
    mkdirSync(illustrationsDir, { recursive: true });
    for (const entry of manifest.assets.illustrations) {
      writeFileSync(join(illustrationsDir, basename(entry.file)), requireFile(files, entry.file));
      illustrations++;
    }
  }

  return { slug, version: manifest.packageVersion, lessons, illustrations, roster };
}

function extract(zipPath: string): Map<string, Buffer> {
  const unzipped = unzipSync(new Uint8Array(readFileSync(zipPath)));
  const files = new Map<string, Buffer>();
  for (const [name, data] of Object.entries(unzipped)) {
    if (name.startsWith("/") || name.includes("\\") || name.split("/").includes("..")) {
      throw new Error(`${zipPath}: 危险的 zip 条目路径 ${name}`);
    }
    files.set(name, Buffer.from(data));
  }
  return files;
}

function textOf(files: Map<string, Buffer>, name: string): string {
  return strFromU8(new Uint8Array(requireFile(files, name)));
}

function requireFile(files: Map<string, Buffer>, name: string): Buffer {
  const bytes = files.get(name);
  if (!bytes) throw new Error(`zip 缺少必需文件 ${name}`);
  return bytes;
}

function verifyChecksums(zipPath: string, manifest: Manifest, files: Map<string, Buffer>): void {
  for (const [file, expected] of Object.entries(manifest.checksums)) {
    const bytes = files.get(file);
    if (!bytes) throw new Error(`${zipPath}: 校验和声明了缺失的文件 ${file}`);
    const actual = `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
    if (actual !== expected) {
      throw new Error(`${zipPath}: ${file} 校验和不匹配(包损坏或被篡改)`);
    }
  }
  const declared = new Set(Object.keys(manifest.checksums));
  for (const file of files.keys()) {
    if (file !== "course.json" && !declared.has(file)) {
      throw new Error(`${zipPath}: 存在未声明的载荷文件 ${file}`);
    }
  }
}

let _manifestValidator: ValidateFunction | null = null;
function manifestValidator(): ValidateFunction {
  if (!_manifestValidator) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    _manifestValidator = ajv.compile(JSON.parse(readFileSync(CONTRACT_PATH, "utf8")));
  }
  return _manifestValidator;
}
