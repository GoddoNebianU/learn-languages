"use client";

import { DictionaryPanel } from "@/components/ui/DictionaryPanel";
import { TextExplainerPanel } from "@/components/ui/TextExplainerPanel";

/**
 * Lesson-page-only overlay that opens when a learner clicks a word in a
 * dialogue line or article paragraph. Renders the `DictionaryPanel` (word
 * lookup) and `TextExplainerPanel` (sentence/paragraph explanation)
 * side-by-side so both the word and its containing context are explained at
 * once — the core of the text-explainer teaching feature.
 *
 * Single shared backdrop: clicking outside either panel closes both.
 * Stacks vertically on narrow screens, sits side-by-side on wide screens.
 *
 * (Other surfaces — library articles, memorize cards — keep using the
 * standalone `DictionaryModal`; this dual-panel overlay is course-only for
 * now and will generalize as the feature expands.)
 */
export interface LessonExplorerOverlayProps {
  word: string;
  /** The sentence containing the clicked word. */
  sentenceText: string;
  queryLang: string;
  defLang: string;
  onClose: () => void;
  /** Explain stream display state, owned by `useLessonWordExplorer` so it survives panel close. */
  explain: {
    markdown: string;
    loading: boolean;
    error: string | null;
    onRegenerate: () => void;
  };
}

export function LessonExplorerOverlay({
  word,
  sentenceText,
  queryLang,
  defLang,
  onClose,
  explain,
}: LessonExplorerOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center gap-4 overflow-y-auto bg-black/30 p-4 pt-[8vh] lg:flex-row lg:items-start lg:justify-center lg:pt-[10vh]"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-md flex-col lg:h-[60vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <DictionaryPanel
          word={word}
          queryLang={queryLang}
          defLang={defLang}
          context={sentenceText}
          onClose={onClose}
        />
      </div>
      <div
        className="flex w-full max-w-md flex-col lg:h-[60vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <TextExplainerPanel
          text={sentenceText}
          markdown={explain.markdown}
          loading={explain.loading}
          error={explain.error}
          onRegenerate={explain.onRegenerate}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
