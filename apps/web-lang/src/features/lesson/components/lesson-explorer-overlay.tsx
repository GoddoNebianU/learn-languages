/**
 * Lesson-only floating overlay: opening a word shows the dictionary panel and
 * the sentence explainer side by side. One shared backdrop closes both.
 * Narrow screens stack vertically; wide screens sit side by side.
 */
import { DictionaryPanel } from "@/components/ui/dictionary-panel";
import { TextExplainerPanel } from "@/components/ui/text-explainer-panel";

export interface LessonExplorerOverlayProps {
  word: string;
  /** Sentence containing the clicked word. */
  sentenceText: string;
  queryLang: string;
  defLang: string;
  onClose: () => void;
  /** Stream state owned by `useLessonWordExplorer` so it survives close/reopen. */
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
        onClick={(event) => event.stopPropagation()}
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
        onClick={(event) => event.stopPropagation()}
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
