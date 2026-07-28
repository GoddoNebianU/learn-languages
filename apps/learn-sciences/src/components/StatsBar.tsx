import { Progress } from "@goddonebianu/design-system/progress";
import type { SubjectStat } from "../store/useProgressStore";

/** 单科目横向条形 */
export function StatsBar({ stat }: { stat: SubjectStat }) {
  const pct = stat.total > 0 ? Math.round((stat.reviewed / stat.total) * 100) : 0;
  return (
    <div className="stats__bar-row">
      <div className="stats__bar-head">
        <span className="stats__bar-name">{stat.name}</span>
        <span className="stats__bar-count">
          <em>{stat.reviewed}</em>/{stat.total} · {pct}%
        </span>
      </div>
      <Progress
        value={pct}
        size="sm"
        showLabel={false}
        data-subject={stat.subjectId}
        className="stats__bar"
        aria-label={`${stat.name} 复习进度`}
      />
    </div>
  );
}
