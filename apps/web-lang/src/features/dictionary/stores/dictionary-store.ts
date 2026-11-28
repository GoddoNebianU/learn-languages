/**
 * Dictionary lookup store.
 *
 * Holds the query, language pair and last result. Toasts are localized via the
 * shared i18n instance so this non-React store stays translation-aware; the
 * page updates the messages on locale change.
 */
import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { toast } from "sonner";

import { callAction } from "@/lib/api";
import { handleResultMessage } from "@/lib/auth-toast";
import { i18n } from "@/lib/i18n";
import type { DictionaryItem } from "@/lib/lang-types";

let toastMessages = {
  searchFailed: i18n.t("common.searchFailed"),
  reLookupSuccessful: i18n.t("common.reLookupSuccessful"),
  reLookupFailed: i18n.t("common.reLookupFailed"),
};

export function setDictionaryToastMessages(messages: Partial<typeof toastMessages>) {
  toastMessages = { ...toastMessages, ...messages };
}

interface DictionaryState {
  query: string;
  queryLang: string;
  definitionLang: string;
  searchResult: DictionaryItem | null;
  isSearching: boolean;
}

interface DictionaryActions {
  setQuery: (query: string) => void;
  setQueryLang: (lang: string) => void;
  setDefinitionLang: (lang: string) => void;
  setSearchResult: (result: DictionaryItem | null) => void;
  search: () => Promise<void>;
  relookup: () => Promise<void>;
  syncFromUrl: (params: { q?: string; ql?: string; dl?: string }) => void;
}

export type DictionaryStore = DictionaryState & DictionaryActions;

const initialState: DictionaryState = {
  query: "",
  queryLang: "english",
  definitionLang: "chinese",
  searchResult: null,
  isSearching: false,
};

export const useDictionaryStore = create<DictionaryStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      setQuery: (query) => set({ query }),
      setQueryLang: (queryLang) => set({ queryLang }),
      setDefinitionLang: (definitionLang) => set({ definitionLang }),
      setSearchResult: (searchResult) => set({ searchResult }),

      search: async () => {
        const { query, queryLang, definitionLang } = get();
        if (!query.trim()) return;

        set({ isSearching: true });
        try {
          const result = await callAction<DictionaryItem>("lookUpDictionary", {
            text: query,
            queryLang,
            definitionLang,
          });

          if (result.success && result.data) {
            set({ searchResult: result.data });
          } else {
            set({ searchResult: null });
            handleResultMessage(result.message, toastMessages.searchFailed, result.code);
          }
        } catch (error) {
          set({ searchResult: null });
          handleResultMessage(
            error instanceof Error ? error.message : undefined,
            toastMessages.searchFailed
          );
        } finally {
          set({ isSearching: false });
        }
      },

      relookup: async () => {
        const { query, queryLang, definitionLang } = get();
        if (!query.trim()) return;

        set({ isSearching: true });
        try {
          const result = await callAction<DictionaryItem>("lookUpDictionary", {
            text: query,
            queryLang,
            definitionLang,
            forceRefresh: true,
          });

          if (result.success && result.data) {
            set({ searchResult: result.data });
            toast.success(toastMessages.reLookupSuccessful);
          } else {
            handleResultMessage(result.message, toastMessages.reLookupFailed, result.code);
          }
        } catch (error) {
          handleResultMessage(
            error instanceof Error ? error.message : undefined,
            toastMessages.reLookupFailed
          );
        } finally {
          set({ isSearching: false });
        }
      },

      syncFromUrl: (params) => {
        const updates: Partial<DictionaryState> = {};
        if (params.q !== undefined) updates.query = params.q;
        if (params.ql !== undefined) updates.queryLang = params.ql;
        if (params.dl !== undefined) updates.definitionLang = params.dl;
        if (Object.keys(updates).length > 0) set(updates);
      },
    }),
    { name: "dictionary-store" }
  )
);
