/* ==========================================================================
 * chapters.ts — 章节正文 markdown 访问层
 *
 * 章节正文构建期内联为字符串（替代 import.meta.glob ?raw）：dev/build 一致、
 * 无重复副本、离线可用。chapter.file 形如
 * 'content/chapters/shudian/01-数字逻辑概论.md'（见 content/syllabus.json）。
 *
 * 运行环境约束（Next.js static export）：
 *   本模块顶层使用 Node fs，只能在 server 代码（app/ 页面或 server-only 模块）
 *   中被 import。需要章节正文的 client 组件请通过 props 接收。
 * ========================================================================== */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const CONTENT_ROOT = join(process.cwd(), 'content');
const CHAPTERS_DIR = join(CONTENT_ROOT, 'chapters');

interface ChapterMdEntry {
  /** chapter.file 形如 'content/chapters/shudian/01-数字逻辑概论.md' */
  file: string;
  md: string;
}

/**
 * 全部章节正文（构建时一次性读取）。每条以 chapter.file 为键，
 * 便于 OutlineClient / 搜索索引通过 file 直接拿到内容。
 *
 * 扫描 content/chapters/<subject>/<chapter>.md，把所有 md 收集起来。
 * 列表推导代替 glob：保持「新增 md 即被收录」的数据驱动性。
 */
function loadAllChapters(): ChapterMdEntry[] {
  const entries: ChapterMdEntry[] = [];
  let subjects: string[];
  try {
    subjects = readdirSync(CHAPTERS_DIR).filter((n) =>
      statSync(join(CHAPTERS_DIR, n)).isDirectory(),
    );
  } catch {
    return entries;
  }
  for (const subject of subjects) {
    const subjectDir = join(CHAPTERS_DIR, subject);
    const files = readdirSync(subjectDir).filter((n) => n.endsWith('.md'));
    for (const name of files) {
      const full = join(subjectDir, name);
      const md = readFileSync(full, 'utf8');
      // chapter.file 形如 'content/chapters/shudian/01-数字逻辑概论.md'
      const file = `content/chapters/${subject}/${name}`;
      entries.push({ file, md });
    }
  }
  return entries;
}

const ALL_CHAPTERS = loadAllChapters();

const CHAPTER_MD_BY_FILE: Map<string, string> = new Map(
  ALL_CHAPTERS.map((e) => [e.file, e.md]),
);

/** 全部章节条目（构建期一次性返回，供搜索索引等场景使用） */
export function listAllChapterMarkdown(): ChapterMdEntry[] {
  return ALL_CHAPTERS;
}

/** 按 chapter.file 取正文；找不到返回 null。 */
export function getChapterMarkdown(file: string): string | null {
  return CHAPTER_MD_BY_FILE.get(file) ?? null;
}
