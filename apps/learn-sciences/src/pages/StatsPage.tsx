import { useEffect } from 'react';
import { PageHeader } from '../components/PageHeader';
import { StatsDonut } from '../components/StatsDonut';
import { StatsBar } from '../components/StatsBar';
import { useProgressStore } from '../store/useProgressStore';
import { useFavoriteStore } from '../store/useFavoriteStore';
import { SYLLABUS, getChapter } from '../data/syllabus';
import { FIELDS_EXAMPLES } from '../data/content';
import { FORMULA_VIEWS } from '../data/formula-registry';

function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  return `${Math.floor(diff / 86400000)} 天前`;
}

export function StatsPage() {
  const totalReviewed = useProgressStore((s) => Object.keys(s.map).length);
  const perSubject = useProgressStore((s) => s.perSubject());
  const recent = useProgressStore((s) => s.recent(12));
  const exampleDoneCount = useProgressStore((s) => s.countExamplesDone());
  const favChapters = useFavoriteStore((s) => s.chapterList());
  const favFormulas = useFavoriteStore((s) => s.formulaList());

  const totalChapters = SYLLABUS.reduce((n, s) => n + s.chapters.length, 0);
  const totalFormulas = FORMULA_VIEWS.reduce((n, v) => n + v.data.formulas.length, 0);
  const totalExamples = FIELDS_EXAMPLES.length;

  useEffect(() => {
    document.title = '复习统计 · 电子技术基础考纲';
  }, []);

  return (
    <div className="stats-page">
      <PageHeader title="复习统计" />
      <div className="stats-page__body">
        <section className="stats__section">
          <StatsDonut value={totalReviewed} total={totalChapters} label="章节复习进度" />
        </section>

        <section className="stats__section">
          <h3 className="stats__section-title">各科目完成率</h3>
          <div className="stats__bars">
            {perSubject.map((s) => (
              <StatsBar key={s.subjectId} stat={s} />
            ))}
          </div>
        </section>

        <section className="stats__section">
          <StatsDonut value={exampleDoneCount} total={totalExamples} label="电磁场例题完成" />
        </section>

        <section className="stats__section">
          <h3 className="stats__section-title">收藏</h3>
          <div className="stats__cards">
            <div className="stats__card">
              <div className="stats__card-num">{favFormulas.length}</div>
              <div className="stats__card-label">收藏公式</div>
            </div>
            <div className="stats__card">
              <div className="stats__card-num">{favChapters.length}</div>
              <div className="stats__card-label">收藏章节</div>
            </div>
            <div className="stats__card">
              <div className="stats__card-num">{totalFormulas}</div>
              <div className="stats__card-label">公式总数</div>
            </div>
          </div>
        </section>

        <section className="stats__section">
          <h3 className="stats__section-title">最近复习</h3>
          {recent.length === 0 ? (
            <div className="stats__empty">
              还没有复习记录。标记章节为「已复习」后这里会显示。
            </div>
          ) : (
            <ul className="stats__recent">
              {recent.map((r, i) => {
                const pair = getChapter(r.subjectId, r.chapterId);
                if (!pair) return null;
                const subjShort =
                  SYLLABUS.find((s) => s.id === r.subjectId)?.short ?? r.subjectId;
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
        </section>
      </div>
    </div>
  );
}
