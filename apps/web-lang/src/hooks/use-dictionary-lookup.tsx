/**
 * Click-to-look-up wiring for any surface that renders clickable text
 * (memorize cards, lesson articles, …).
 *
 * Owns the selected word/context, the user's preferred definition language
 * (localStorage, read after mount) and the shared {@link DictionaryModal}.
 * `queryLang` is the language of the text being read.
 */
import { useEffect, useState, type ReactElement } from "react";

import { DictionaryModal } from "@/components/ui/dictionary-modal";
import { getDictDefLang } from "@/lib/dictionary";

export function useDictionaryLookup(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  dictionaryModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [context, setContext] = useState<string | undefined>(undefined);
  const [defLang, setDefLang] = useState("english");

  useEffect(() => {
    setDefLang(getDictDefLang());
  }, []);

  const onWordClick = (nextWord: string, nextContext?: string) => {
    setWord(nextWord);
    setContext(nextContext);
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
