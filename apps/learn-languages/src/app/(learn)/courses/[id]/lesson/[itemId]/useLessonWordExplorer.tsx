"use client";

import { useEffect, useState, type ReactElement } from "react";
import { LessonExplorerOverlay } from "./LessonExplorerOverlay";
import { getDictDefLang } from "@/shared/constants/dictionary";
import { useExplainStream } from "@/hooks/useExplainStream";

/**
 * Lesson-page word-explorer wiring: when a learner clicks a word, this opens
 * the `LessonExplorerOverlay` showing BOTH the dictionary lookup (for the
 * word) and the text explanation (for the sentence the word sits in).
 *
 * The explain stream lives HERE (not in `TextExplainerPanel`) so it survives
 * panel close/reopen: closing the overlay only hides it (`setWord(null)`),
 * while the SSE stream keeps running in the background and caches on the
 * server when done. Reopening the same sentence shows the accumulated
 * markdown without restarting.
 */
export function useLessonWordExplorer(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  explorerModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [sentenceText, setSentenceText] = useState<string>("");
  const [defLang, setDefLang] = useState("english");
  const explain = useExplainStream();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only available post-mount
    setDefLang(getDictDefLang());
  }, []);

  useEffect(() => {
    if (sentenceText) {
      explain.start({ text: sentenceText, queryLang, definitionLang: defLang });
    }
  }, [sentenceText, queryLang, defLang]);

  const onWordClick = (w: string, ctx?: string) => {
    setWord(w);
    setSentenceText(ctx ?? w);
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
          explain.start({ text: sentenceText, queryLang, definitionLang: defLang }, true),
      }}
    />
  ) : null;

  return { onWordClick, explorerModal };
}
