/**
 * Lesson word explorer: clicking a word opens the dual panel (dictionary for
 * the word + SSE explainer for the clicked sentence).
 *
 * The explainer stream lives here (not in `TextExplainerPanel`) so closing the
 * overlay only hides it — the SSE keeps running and its markdown survives
 * reopen.
 */
import { useEffect, useState, type ReactElement } from "react";

import { getDictDefLang } from "@/lib/dictionary";
import { useExplainStream } from "@/hooks/use-explain-stream";
import { LessonExplorerOverlay } from "@/features/lesson/components/lesson-explorer-overlay";

export function useLessonWordExplorer(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  explorerModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [sentenceText, setSentenceText] = useState<string>("");
  const [defLang] = useState(getDictDefLang);
  const explain = useExplainStream();

  useEffect(() => {
    if (sentenceText) {
      void explain.start({ text: sentenceText, queryLang, definitionLang: defLang });
    }
  }, [sentenceText, queryLang, defLang]);

  const onWordClick = (clicked: string, context?: string) => {
    setWord(clicked);
    setSentenceText(context ?? clicked);
  };

  const close = () => {
    setWord(null);
  };

  const explorerModal = word ? (
    <LessonExplorerOverlay
      word={word}
      sentenceText={sentenceText}
      queryLang={queryLang}
      defLang={defLang}
      onClose={close}
      explain={{
        markdown: explain.markdown,
        loading: explain.loading,
        error: explain.error,
        onRegenerate: () =>
          void explain.start({ text: sentenceText, queryLang, definitionLang: defLang }, true),
      }}
    />
  ) : null;

  return { onWordClick, explorerModal };
}
