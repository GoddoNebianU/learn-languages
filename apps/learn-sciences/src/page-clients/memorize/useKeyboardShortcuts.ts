"use client";
/** MemorizeClient 键盘快捷键（←/→/Space/n/l/p/m）。抽出为 hook 便于隔离 effect 依赖。 */
import { useEffect } from "react";
import { isEditableTarget, SPACE, ENTER } from "./utils";

interface UseMemorizeKeyboardOpts {
  total: number;
  hasCurrent: boolean;
  viewId: string;
  revealed: boolean;
  go: (dir: 1 | -1) => void;
  mainAction: () => void;
  toggleCurrentKnown: () => void;
}

export function useMemorizeKeyboard({
  total,
  hasCurrent,
  viewId,
  revealed,
  go,
  mainAction,
  toggleCurrentKnown,
}: UseMemorizeKeyboardOpts): void {
  useEffect(() => {
    if (total === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "n") {
        e.preventDefault();
        go(1);
      } else if (k === "ArrowLeft" || k === "l" || k === "p") {
        e.preventDefault();
        go(-1);
      } else if (k === SPACE || k === ENTER) {
        e.preventDefault();
        mainAction();
      } else if (k === "m") {
        if (hasCurrent) {
          e.preventDefault();
          toggleCurrentKnown();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total, hasCurrent, viewId, revealed, go, mainAction, toggleCurrentKnown]);
}
