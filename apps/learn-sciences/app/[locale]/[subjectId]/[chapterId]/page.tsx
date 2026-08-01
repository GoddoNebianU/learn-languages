import { setRequestLocale } from "next-intl/server";
import { SYLLABUS, getChapter } from "@/data/syllabus";
import { getChapterMarkdown } from "@/data/chapters";
import { OutlineClient } from "@/page-clients/OutlineClient";
import { notFound } from "next/navigation";
import { SUPPORTED_LOCALES } from "@/config/i18n";

/**
 * 大纲页（兜底动态路由）：/{locale}/dianci/01、/{locale}/zikong/02 等。
 *
 * Server Component：
 *   - generateStaticParams 从 SUPPORTED_LOCALES × SYLLABUS 枚举所有 locale × 科目 × 章节
 *   - 按 params 解析 { subject, chapter, md }，传给 OutlineClient
 *
 * Next 16 的 params 是 Promise，server 端 await 后用。
 */
export function generateStaticParams() {
  const out: { locale: string; subjectId: string; chapterId: string }[] = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const subject of SYLLABUS) {
      for (const chapter of subject.chapters) {
        out.push({ locale, subjectId: subject.id, chapterId: chapter.id });
      }
    }
  }
  return out;
}

export default async function OutlinePage({
  params,
}: {
  params: Promise<{ locale: string; subjectId: string; chapterId: string }>;
}) {
  const { locale, subjectId, chapterId } = await params;
  setRequestLocale(locale);
  const pair = getChapter(subjectId, chapterId);
  if (!pair) notFound();
  const md = getChapterMarkdown(pair.chapter.file) ?? "";
  return <OutlineClient subject={pair.subject} chapter={pair.chapter} md={md} />;
}
