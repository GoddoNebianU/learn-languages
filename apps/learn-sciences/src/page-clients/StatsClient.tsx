"use client";
/* ==========================================================================
 * StatsClient.tsx — 复习统计页的 client 部分
 *
 * 数据（SYLLABUS/FORMULA_VIEWS/FIELDS_EXAMPLES）由 server 端 page.tsx 通过
 * props 传入（content.ts / formula-registry.ts 现为 server-only）。
 * ========================================================================== */
import { useEffect } from "react";
import { History } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Heading } from "@goddonebianu/design-system/heading";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import type { Chapter, Example, Subject } from "../data/types";
import type { FormulaView } from "../data/formula-registry";
import { PageHeader } from "../components/PageHeader";
import { StatsDonut } from "../components/StatsDonut";
import { StatsBar } from "../components/StatsBar";
import { useProgressStore } from "../store/useProgressStore";
import { useFavoriteStore, parseChapterKey, parseFormulaKey } from "../store/useFavoriteStore";

interface StatsClientProps {
  syllabus: Subject[];
  formulaViews: FormulaView[];
  examples: Example[];
}

function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return "刚刚";
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  return `${Math.floor(diff / 86400000)} 天前`;
}

/** 通过 subjectId+chapterId 在大纲里查章节；server 端预传入，省得 client 再算 */
function findChapter(
  syllabus: Subject[],
  subjectId: string,
  chapterId: string
): { subject: Subject; chapter: Chapter } | null {
  const subject = syllabus.find((s) => s.id === subjectId);
  if (!subject) return null;
  const chapter = subject.chapters.find((c) => c.id === chapterId);
  return chapter ? { subject, chapter } : null;
}

export function StatsClient({ syllabus, formulaViews, examples }: StatsClientProps) {
  /* Select raw state (stable references from Zustand) instead of calling store
     methods that allocate new arrays/objects on each call — useShallow cannot
     stabilize those, causing React 19 getServerSnapshot infinite loops. The
     derived computations below are memoized automatically by React Compiler. */
  const map = useProgressStore((s) => s.map);
  const exampleMap = useProgressStore((s) => s.exampleMap);
  const favItems = useFavoriteStore((s) => s.items);

  const totalReviewed = Object.keys(map).length;
  const exampleDoneCount = Object.keys(exampleMap).length;
  const favChapters = Object.keys(favItems).reduce<number>(
    (n, k) => n + (parseChapterKey(k) ? 1 : 0),
    0
  );
  const favFormulas = Object.keys(favItems).reduce<number>(
    (n, k) => n + (parseFormulaKey(k) ? 1 : 0),
    0
  );

  const perSubject = syllabus.map((s) => {
    let reviewed = 0;
    for (const c of s.chapters) if (map[`${s.id}/${c.id}`]) reviewed++;
    return { subjectId: s.id, name: s.name, short: s.short, reviewed, total: s.chapters.length };
  });

  const recent = Object.entries(map)
    .map(([k, at]) => {
      const [subjectId, chapterId] = k.split("/");
      return { subjectId, chapterId, at };
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, 12);

  const totalChapters = syllabus.reduce((n, s) => n + s.chapters.length, 0);
  const totalFormulas = formulaViews.reduce((n, v) => n + v.data.formulas.length, 0);
  const totalExamples = examples.length;

  useEffect(() => {
    document.title = "复习统计 · 电子技术基础考纲";
  }, []);

  return (
    <div className="stats-page">
      <PageHeader title="复习统计" />
      <div className="stats-page__body">
        <Card variant="default" padding="md" className="stats__section">
          <StatsDonut value={totalReviewed} total={totalChapters} label="章节复习进度" />
        </Card>

        <Card variant="default" padding="md" className="stats__section">
          <Heading level="h3" className="stats__section-title">
            各科目完成率
          </Heading>
          <div className="stats__bars">
            {perSubject.map((s) => (
              <StatsBar key={s.subjectId} stat={s} />
            ))}
          </div>
        </Card>

        <Card variant="default" padding="md" className="stats__section">
          <StatsDonut value={exampleDoneCount} total={totalExamples} label="电磁场例题完成" />
        </Card>

        <Card variant="default" padding="md" className="stats__section">
          <Heading level="h3" className="stats__section-title">
            收藏
          </Heading>
          <div className="stats__cards">
            <div className="stats__card">
              <div className="stats__card-num">{favFormulas}</div>
              <div className="stats__card-label">收藏公式</div>
            </div>
            <div className="stats__card">
              <div className="stats__card-num">{favChapters}</div>
              <div className="stats__card-label">收藏章节</div>
            </div>
            <div className="stats__card">
              <div className="stats__card-num">{totalFormulas}</div>
              <div className="stats__card-label">公式总数</div>
            </div>
          </div>
        </Card>

        <Card variant="default" padding="md" className="stats__section">
          <Heading level="h3" className="stats__section-title">
            最近复习
          </Heading>
          {recent.length === 0 ? (
            <EmptyState
              icon={<History size={24} />}
              title="还没有复习记录"
              description="标记章节为「已复习」后这里会显示。"
            />
          ) : (
            <ul className="stats__recent">
              {recent.map((r, i) => {
                const pair = findChapter(syllabus, r.subjectId, r.chapterId);
                if (!pair) return null;
                const subjShort = syllabus.find((s) => s.id === r.subjectId)?.short ?? r.subjectId;
                return (
                  <li
                    key={`${r.subjectId}-${r.chapterId}-${r.at}-${i}`}
                    className="stats__recent-item"
                  >
                    <span className="stats__recent-dot" data-subject={r.subjectId} />
                    <span className="stats__recent-subject">{subjShort}</span>
                    <span className="stats__recent-title">{pair.chapter.title}</span>
                    <span className="stats__recent-time">{formatTime(r.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
