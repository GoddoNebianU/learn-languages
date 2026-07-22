"use client";

import { DictionaryPanel } from "@/components/ui/DictionaryPanel";

/**
 * Standalone dictionary lookup modal — fixed overlay wrapping
 * `DictionaryPanel`. Used by consumers that show a single dictionary popup
 * (library articles, memorize cards, ...).
 *
 * The lesson page does NOT use this: it renders `DictionaryPanel` and
 * `TextExplainerPanel` side-by-side inside `LessonExplorerOverlay` so a word
 * click opens both the dictionary and the sentence/paragraph explanation.
 */
interface DictionaryModalProps {
  word: string;
  queryLang: string;
  defLang: string;
  context?: string;
  onClose: () => void;
}

export function DictionaryModal({ word, queryLang, defLang, context, onClose }: DictionaryModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-[15vh]" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <DictionaryPanel
          word={word}
          queryLang={queryLang}
          defLang={defLang}
          context={context}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
