"use client";

import { useEffect, useState, type ReactElement } from "react";
import { DictionaryModal } from "@/components/ui/DictionaryModal";
import { getDictDefLang } from "@/shared/constants/dictionary";

/**
 * Word-lookup wiring shared by any page that renders clickable text and a
 * dictionary popup (course lessons, library articles, ...).
 *
 * Encapsulates the cross-cutting concern that was previously inlined in
 * LessonViewClient: the opened word + its context, the user's preferred
 * definition language (read from localStorage post-mount), and the modal
 * itself. `ClickableWords` is already a shared component — this hook wires it
 * to the shared `DictionaryModal` so consumers don't duplicate the glue.
 *
 * `queryLang` is the language of the text being read (page-supplied, e.g. the
 * course language or the article language, lower-cased).
 *
 * Usage:
 *   const { onWordClick, dictionaryModal } = useDictionaryLookup(lang);
 *   <ClickableWords onClick={onWordClick}>{text}</ClickableWords>
 *   ...render tree...
 *   {dictionaryModal}
 */
export function useDictionaryLookup(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  dictionaryModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [context, setContext] = useState<string | undefined>(undefined);
  const [defLang, setDefLang] = useState("english");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only available post-mount
    setDefLang(getDictDefLang());
  }, []);

  const onWordClick = (w: string, ctx?: string) => {
    setWord(w);
    setContext(ctx);
  };

  const close = () => {
    setWord(null);
    setContext(undefined);
  };

  const dictionaryModal = word ? (
    <DictionaryModal
      word={word}
      queryLang={queryLang}
      defLang={defLang}
      context={context}
      onClose={close}
    />
  ) : null;

  return { onWordClick, dictionaryModal };
}
