import { useEffect, useRef, type ReactNode } from "react";

import type { TabId } from "@/features/lesson/types";

interface SectionShellProps {
  id: TabId;
  children: ReactNode;
}

/** Focusable tab panel; remounts per tab so the entrance animation replays. */
export function SectionShell({ id, children }: SectionShellProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [id]);

  return (
    <div
      key={id}
      ref={ref}
      role="tabpanel"
      id={`lesson-panel-${id}`}
      aria-labelledby={`lesson-tab-${id}`}
      tabIndex={-1}
      className="lesson-section-in lesson-section-panel focus:outline-none"
    >
      {children}
    </div>
  );
}
