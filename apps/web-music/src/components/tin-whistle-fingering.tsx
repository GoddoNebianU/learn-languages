import { cn } from "@goddonebianu/design-system/cn";
import type { HoleState, TinWhistleNote } from "@/lib/tin-whistle-data";

interface TinWhistleFingeringProps {
  note: TinWhistleNote;
}

/** 单个指孔圆点：covered 实心 / half 左半实心（◐ 半孔）/ open 描边 */
function HoleDot({ state }: { state: HoleState }) {
  if (state === "half") {
    return (
      <span className="relative block h-3 w-3 overflow-hidden rounded-full border-2 border-foreground bg-transparent">
        <span className="absolute inset-y-0 left-0 w-1/2 bg-foreground" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "block h-3 w-3 rounded-full",
        state === "covered"
          ? "bg-foreground"
          : "border-2 border-foreground bg-transparent",
      )}
    />
  );
}

/**
 * 纯 CSS/div 的竖版哨笛指法图：顶部宽吹嘴头 + 窄管身，
 * 管身内 6 个指孔自上而下对应 holes[0]（近吹嘴端）→ holes[5]。
 * holes 状态渲染：covered 实心圆（按住）、half 左半实心圆（半孔）、open 描边圆（打开）。
 */
export function TinWhistleFingering({ note }: TinWhistleFingeringProps) {
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      {/* 吹嘴头：比管身宽，圆顶 */}
      <div className="h-4 w-12 rounded-t-full bg-primary-100 dark:bg-primary-900/40" />
      {/* 管身：6 孔纵向排列 */}
      <div className="flex w-9 flex-col items-center gap-2 rounded-b border border-border bg-muted pt-2 pb-3">
        {note.holes.map((state, index) => (
          <HoleDot key={`${note.name}-${index}`} state={state} />
        ))}
      </div>
    </div>
  );
}
