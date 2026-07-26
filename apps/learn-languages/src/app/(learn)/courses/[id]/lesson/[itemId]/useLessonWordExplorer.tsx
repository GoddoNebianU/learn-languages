"use client";

import { useEffect, useState, type ReactElement } from "react";
import { LessonExplorerOverlay } from "./LessonExplorerOverlay";
import { getDictDefLang } from "@/shared/constants/dictionary";

/**
 * Lesson-page word-explorer wiring: when a learner clicks a word, this opens
 * the `LessonExplorerOverlay` showing BOTH the dictionary lookup (for the
 * word) and the text explanation (for the sentence/paragraph the word sits
 * in).
 *
 * Course-page counterpart to `useDictionaryLookup` (which opens only the
 * dictionary modal). `queryLang` is the course's target language. The
 * definition language follows the user's stored dictionary preference.
 *
 * Usage:
 *   const { onWordClick, explorerModal } = useLessonWordExplorer(courseLang);
 *   <ClickableWords onClick={onWordClick}>{line.text}</ClickableWords>
 *   ...render tree...
 *   {explorerModal}
 */
export function useLessonWordExplorer(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  explorerModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [sentenceText, setSentenceText] = useState<string>("");
  const [defLang, setDefLang] = useState("english");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only available post-mount
    setDefLang(getDictDefLang());
  }, []);

  const onWordClick = (w: string, ctx?: string) => {
    setWord(w);
    setSentenceText(ctx ?? w);
  };

  const close = () => {
    setWord(null);
    setSentenceText("");
  };

  const explorerModal = word ? (
    <LessonExplorerOverlay
      word={word}
      sentenceText={sentenceText}
      queryLang={queryLang}
      defLang={defLang}
      onClose={close}
    />
  ) : null;

  return { onWordClick, explorerModal };
}
