"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useDictionaryStore } from "./stores/dictionaryStore";
import { useShallow } from "zustand/react/shallow";
import { DictionaryEntry } from "./DictionaryEntry";
import { actionCreateCard } from "@/modules/card/card-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";
import type { CardType } from "@/modules/card/card-action-dto";
import { Button } from "@/design-system/button";
import { Card } from "@/design-system/card";
import { Input } from "@/design-system/input";
import { Select } from "@/design-system/select";
import { HStack, VStack } from "@/design-system/stack";
import { Skeleton } from "@/design-system/skeleton";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";

interface NormalModeProps {
  queryLang: string;
  definitionLang: string;
  decks: ActionOutputDeck[];
  isLoggedIn: boolean;
}

export function NormalMode({ queryLang, definitionLang, decks, isLoggedIn }: NormalModeProps) {
  const t = useTranslations("dictionary");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { speak, playOrReplay, isLoading } = useAudioPlayer();
  const { handleError } = useAuthToast();

  const {
    query,
    searchResult,
    isSearching,
    setQuery,
    search,
    relookup,
    syncFromUrl,
  } = useDictionaryStore(
    useShallow((s) => ({
      query: s.query,
      searchResult: s.searchResult,
      isSearching: s.isSearching,
      setQuery: s.setQuery,
      search: s.search,
      relookup: s.relookup,
      syncFromUrl: s.syncFromUrl,
    }))
  );

  const [isSaving, setIsSaving] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<number | undefined>(undefined);

  // Mount-only hydration — localStorage access cannot live in useState's lazy
  // initializer (project rule: browser API only inside effects/handlers).
  useEffect(() => {
    const saved = localStorage.getItem("dictionary-deck-id");
    const parsed = saved ? Number(saved) : undefined;
    if (parsed !== undefined && !Number.isNaN(parsed)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedDeckId(parsed);
    }
  }, []);

  useEffect(() => {
    if (decks.length === 0) return;
    if (selectedDeckId === undefined || !decks.some((d) => d.id === selectedDeckId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedDeckId(decks[0].id);
    }
  }, [decks, selectedDeckId]);

  useEffect(() => {
    const q = searchParams.get("q") || undefined;
    const ql = searchParams.get("ql") || undefined;
    const dl = searchParams.get("dl") || undefined;

    syncFromUrl({ q, ql, dl });

    if (q) {
      search();
    }
  }, [searchParams, syncFromUrl, search]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!query.trim()) return;

    const params = new URLSearchParams({
      q: query,
      ql: queryLang,
      dl: definitionLang,
    });

    router.push(`/dictionary?${params.toString()}`);
  };

  const handleSave = async () => {
    if (!isLoggedIn) {
      toast.error(t("pleaseLogin"));
      return;
    }
    if (decks.length === 0) {
      toast.error(t("pleaseCreateFolder"));
      return;
    }
    if (!searchResult?.entries?.length) {
      toast.error(t("noDictionaryItemToSave"));
      return;
    }

    const deckId = selectedDeckId ?? decks[0]?.id;

    if (!deckId) {
      toast.error(t("noDeckSelected"));
      return;
    }

    setIsSaving(true);

    try {
      const hasIpa = searchResult.entries.some((e) => e.ipa);
      const hasSpaces = searchResult.standardForm.includes(" ");
      let cardType: CardType = "WORD";
      if (!hasIpa) {
        cardType = "SENTENCE";
      } else if (hasSpaces) {
        cardType = "PHRASE";
      }

      const ipa = searchResult.entries.find((e) => e.ipa)?.ipa || null;
      const meanings = searchResult.entries.map((e) => ({
        partOfSpeech: e.partOfSpeech || null,
        definition: e.definition,
        examples: e.example ? [{ example: e.example, translation: e.exampleTranslation ?? null }] : [],
      }));

      const cardResult = await actionCreateCard({
        deckId,
        word: searchResult.standardForm,
        ipa,
        queryLang,
        cardType,
        meanings,
      });

      if (!cardResult.success) {
        toast.error(cardResult.message || t("saveFailed"));
        setIsSaving(false);
        return;
      }

      const deckName = decks.find((d) => d.id === deckId)?.name ?? "";
      toast.success(t("savedToFolder", { folderName: deckName }));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDictClick = (word: string) => {
    const params = new URLSearchParams({
      q: word,
      ql: queryLang,
      dl: definitionLang,
    });
    router.push(`/dictionary?${params.toString()}`);
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="text"
          name="searchQuery"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          variant="search"
          required
          containerClassName="flex-1"
        />
        <Button
          variant="light"
          type="submit"
          className="rounded-full px-6 whitespace-nowrap"
          loading={isSearching}
        >
          {t("search")}
        </Button>
      </form>

      <div className="mt-8">
        {isSearching ? (
          <VStack align="center" className="py-12">
            <Skeleton variant="circular" className="mb-3 h-8 w-8" />
            <p className="text-gray-600">{t("searching")}</p>
          </VStack>
        ) : query && !searchResult ? (
          <div className="py-12 text-center">
            <p className="text-xl text-gray-800">{t("noResults")}</p>
            <p className="mt-2 text-gray-600">{t("tryOtherWords")}</p>
          </div>
        ) : searchResult ? (
          <Card padding="md">
            <div className="mb-6 flex items-start justify-between">
              <div className="flex-1">
                <h2 className="mb-2 flex items-center gap-2 text-3xl font-bold text-gray-800">
                  {searchResult.standardForm}
                  <SpeakButtons text={searchResult.standardForm} playOrReplay={playOrReplay} regenerate={speak} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={(err) => handleError(err, t("unexpectedError"))} />
                </h2>
                {searchResult.inflectionNote && (
                  <p className="mb-2 text-sm text-amber-600 bg-amber-50 rounded-md px-3 py-1.5 inline-block">
                    {searchResult.inflectionNote}
                  </p>
                )}
              </div>
              <HStack align="center" gap={2} className="ml-4">
                {isLoggedIn && decks.length > 0 && (
                  <Select
                    id="deck-select"
                    variant="bordered"
                    size="sm"
                    value={selectedDeckId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setSelectedDeckId(id);
                      localStorage.setItem("dictionary-deck-id", String(id));
                    }}
                  >
                    {decks.map((deck) => (
                      <option key={deck.id} value={deck.id}>
                        {deck.name}
                      </option>
                    ))}
                  </Select>
                )}
                <Button
                  variant="light"
                  onClick={handleSave}
                  className="w-10 shrink-0"
                  title={t("saveToFolder")}
                  loading={isSaving}
                  disabled={isSaving}
                >
                  <Plus />
                </Button>
              </HStack>
            </div>

            <div className="space-y-6">
              {searchResult.entries.map((entry, index) => (
                <div key={index} className="border-t border-gray-200 pt-4">
                  <DictionaryEntry entry={entry} speak={speak} playOrReplay={playOrReplay} isLoading={isLoading} isLoggedIn={isLoggedIn} onError={(err) => handleError(err, t("unexpectedError"))} onClickWord={handleDictClick} />
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-gray-200 pt-4">
              <Button variant="light" onClick={relookup} className="text-sm" loading={isSearching}>
                <RefreshCw className="h-4 w-4" />
                {t("relookup")}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="py-12 text-center">
            <p className="mb-2 text-xl text-gray-800">{t("welcomeTitle")}</p>
            <p className="text-gray-600">{t("welcomeHint")}</p>
          </div>
        )}
      </div>
    </>
  );
}
