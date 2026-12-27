import { useEffect, useState } from "react";
import { loadAllCards } from "../lib/load-all-cards";
import { errorMessage } from "@/lib/errors";
import { t } from "@/lib/i18n";
import type { Card } from "../types";

const empty = {
  cards: [] as Card[],
  loaded: 0,
  total: 0,
  isLoading: false,
  error: null as string | null,
};

export function useBatchedCards(deckId: number | null, includeHidden = false) {
  const [state, setState] = useState({ ...empty, isLoading: deckId !== null });
  useEffect(() => {
    if (deckId === null) {
      setState(empty);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState({ ...empty, isLoading: true });
    void loadAllCards(
      deckId,
      includeHidden,
      (loaded, total) => setState((prev) => ({ ...prev, loaded, total })),
      signal
    )
      .then((cards) => {
        if (signal.aborted) return;
        if (!cards) throw new Error(t("common.loadFailed"));
        setState({ ...empty, cards, loaded: cards.length, total: cards.length });
      })
      .catch((error) => {
        if (!signal.aborted)
          setState({ ...empty, error: errorMessage(error, t("common.loadFailed")) });
      });
    return () => controller.abort();
  }, [deckId, includeHidden]);
  return { ...state, progress: state.total ? Math.round((state.loaded / state.total) * 100) : 0 };
}
