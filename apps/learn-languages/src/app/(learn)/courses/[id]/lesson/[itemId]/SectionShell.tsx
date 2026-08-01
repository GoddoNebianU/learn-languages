"use client";

import { useEffect, useRef } from "react";
import type { TabId } from "./types";

interface SectionShellProps {
  id: TabId;
  children: React.ReactNode;
}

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
      className="lesson-section-in focus:outline-none"
    >
      {children}
    </div>
  );
}
