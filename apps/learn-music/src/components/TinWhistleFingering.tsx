import { cn } from "@goddonebianu/design-system/cn";
import type { TinWhistleNote } from "@/lib/tinWhistleData";

interface TinWhistleFingeringProps {
  note: TinWhistleNote;
  size?: "sm" | "lg";
}

/** 各尺寸的头部 / 管身 / 指孔几何（4px 基准） */
const SIZE_STYLES = {
  sm: {
    head: "h-4 w-12",
    tube: "w-9 gap-2 pt-2 pb-3",
    hole: "h-3 w-3",
  },
  lg: {
    head: "h-6 w-20",
    tube: "w-14 gap-3 pt-3 pb-5",
    hole: "h-5 w-5",
  },
} as const;

/**
 * 纯 CSS/div 的竖版哨笛指法图：顶部宽吹嘴头 + 窄管身，
 * 管身内 6 个指孔自上而下对应 holes[0]（近吹嘴端）→ holes[5]。
 * holes[i] === true 渲染为实心圆（按住），false 渲染为描边圆（打开）。
 */
export function TinWhistleFingering({ note, size = "sm" }: TinWhistleFingeringProps) {
  const s = SIZE_STYLES[size];

  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      {/* 吹嘴头：比管身宽，圆顶 */}
      <div className={cn("rounded-t-full bg-primary-100 dark:bg-primary-900/40", s.head)} />
      {/* 管身：6 孔纵向排列 */}
      <div
        className={cn("flex flex-col items-center rounded-b border border-border bg-muted", s.tube)}
      >
        {note.holes.map((covered, index) => (
          <span
            key={`${note.name}-${index}`}
            className={cn(
              "rounded-full",
              s.hole,
              covered ? "bg-foreground" : "border-2 border-foreground bg-transparent"
            )}
          />
        ))}
      </div>
    </div>
  );
}
