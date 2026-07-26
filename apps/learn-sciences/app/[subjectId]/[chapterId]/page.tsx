import { SYLLABUS, getChapter } from "@/data/syllabus";
import { getChapterMarkdown } from "@/data/chapters";
import { OutlineClient } from "@/page-clients/OutlineClient";
import { notFound } from "next/navigation";

/**
 * 大纲页（兜底动态路由）：/shudian/01、/modian/02、/dianci/05 等。
 *
 * Server Component：
 *   - generateStaticParams 从 syllabus 枚举所有 subjectId × chapterId 组合
 *   - 按 params 解析 { subject, chapter, md }，传给 OutlineClient
 *
 * Next 16 的 params 是 Promise，server 端 await 后用。
 */
export function generateStaticParams() {
  const out: { subjectId: string; chapterId: string }[] = [];
  for (const subject of SYLLABUS) {
    for (const chapter of subject.chapters) {
      out.push({ subjectId: subject.id, chapterId: chapter.id });
    }
  }
  return out;
}

export default async function OutlinePage({
  params,
}: {
  params: Promise<{ subjectId: string; chapterId: string }>;
}) {
  const { subjectId, chapterId } = await params;
  const pair = getChapter(subjectId, chapterId);
  if (!pair) notFound();
  const md = getChapterMarkdown(pair.chapter.file) ?? "";
  return (
    <OutlineClient subject={pair.subject} chapter={pair.chapter} md={md} />
  );
}
