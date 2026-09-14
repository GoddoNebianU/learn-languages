/**
 * unpack-courses —— 编译期课程包装载 CLI。
 *
 * 扫描 course-packages/*.zip,逐个校验(契约 + schemaVersion + sha256)
 * 并解包到 src/data/courses 与 public/courses。全量替换、幂等;
 * 由 postinstall / predev / prebuild 自动触发,也可手动运行。
 *
 *   npx tsx scripts/courses/unpack-courses.ts            解包全部
 *   npx tsx scripts/courses/unpack-courses.ts --check    只校验不落盘(CI/测试)
 */
import { resolve } from "node:path";
import { listPackageZips, readCoursePackage, unpackCourse } from "./lib/course-package";

function main(): void {
  const appRoot = process.cwd();
  const packagesDir = resolve(appRoot, "course-packages");
  const checkOnly = process.argv.includes("--check");

  const zips = listPackageZips(packagesDir);
  if (zips.length === 0) {
    console.error(`No course packages found in ${packagesDir}`);
    console.error("课程包由 course-generator 产出(见 ~/Code/course-generator README)。");
    process.exit(1);
  }

  const seenSlugs = new Set<string>();
  for (const zipPath of zips) {
    const pkg = readCoursePackage(zipPath);
    const slug = pkg.manifest.course.id;
    if (seenSlugs.has(slug)) {
      console.error(`${zipPath}: 课程 "${slug}" 有多个版本包同时存在,请只保留一个`);
      process.exit(1);
    }
    seenSlugs.add(slug);
    if (checkOnly) {
      console.log(
        `  ok  ${slug}@${pkg.manifest.packageVersion} — ${pkg.manifest.chapters.reduce((n, c) => n + c.lessons.length, 0)} lessons, ${pkg.manifest.assets.illustrations.length} illustrations`
      );
      continue;
    }
    const summary = unpackCourse(appRoot, pkg);
    console.log(
      `  unpacked  ${summary.slug}@${summary.version} — ${summary.lessons} lessons, ${summary.illustrations} illustrations${summary.roster ? ", roster" : ""}`
    );
  }
  if (!checkOnly) console.log(`\n${zips.length} course package(s) loaded.`);
}

main();
