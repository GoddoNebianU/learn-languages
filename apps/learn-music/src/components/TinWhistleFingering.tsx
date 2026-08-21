import { cn } from "@goddonebianu/design-system/cn";
import type { TinWhistleNote } from "@/lib/tinWhistleData";

interface TinWhistleFingeringProps {
  note: TinWhistleNote;
}

/**
 * 纯 CSS/div 的竖版哨笛指法图：顶部宽吹嘴头 + 窄管身，
 * 管身内 6 个指孔自上而下对应 holes[0]（近吹嘴端）→ holes[5]。
 * holes[i] === true 渲染为实心圆（按住），false 渲染为描边圆（打开）。
 */
export function TinWhistleFingering({ note }: TinWhistleFingeringProps) {
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      {/* 吹嘴头：比管身宽，圆顶 */}
      <div className="h-4 w-12 rounded-t-full bg-primary-100 dark:bg-primary-900/40" />
      {/* 管身：6 孔纵向排列 */}
      <div className="flex w-9 flex-col items-center gap-2 rounded-b border border-border bg-muted pt-2 pb-3">
        {note.holes.map((covered, index) => (
          <span
            key={`${note.name}-${index}`}
            className={cn(
              "h-3 w-3 rounded-full",
              covered ? "bg-foreground" : "border-2 border-foreground bg-transparent"
            )}
          />
        ))}
      </div>
    </div>
  );
}
