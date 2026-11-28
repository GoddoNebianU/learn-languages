/**
 * Dictionary "Reading" mode: paste a word → look it up → save it to the target
 * deck in one gesture, then offer re-search / delete on the created card.
 *
 * Typing is rejected on purpose (paste-only) — this mode is for reading real
 * text and capturing unknown words instantly.
 */
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";
import { Select } from "@goddonebianu/design-system/select";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack } from "@goddonebianu/design-system/stack";

import { DictionaryResult } from "@/features/dictionary/components/dictionary-result";
import {
  getStatusDisplay,
  type ProcessingState,
} from "@/features/dictionary/components/reading-status";
import type { Card as CardData } from "@/features/cards/types";
import type { Deck } from "@/features/decks/types";
import { useAuthToast } from "@/lib/use-auth-toast";
import { callAction } from "@/lib/api";
import { callRawAction } from "@/lib/action-raw";
import { buildCardPayloadFromLookup } from "@/lib/card-payload";
import type { CreateCardResult, DictionaryItem } from "@/lib/lang-types";

interface ReadingModeProps {
  queryLang: string;
  definitionLang: string;
  decks: Deck[];
  isLoggedIn: boolean;
}

export function ReadingMode({ queryLang, definitionLang, decks, isLoggedIn }: ReadingModeProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { handleResultMessage } = useAuthToast();

  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(decks[0]?.id ?? null);
  const [inputValue, setInputValue] = useState("");
  const [processingState, setProcessingState] = useState<ProcessingState>("idle");
  const [lastResult, setLastResult] = useState<{ word: string; deckName: string } | null>(null);
  const [readingSearchResult, setReadingSearchResult] = useState<DictionaryItem | null>(null);
  const [currentCardId, setCurrentCardId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isRequerying, setIsRequerying] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const prevLengthRef = useRef(0);

  const hasDeck = selectedDeckId !== null;
  const isProcessing = processingState === "looking-up" || processingState === "saving";

  // Decks arrive asynchronously in the SPA; pick a valid default once loaded.
  useEffect(() => {
    if (decks.length === 0) return;
    setSelectedDeckId((current) =>
      current !== null && decks.some((deck) => deck.id === current)
        ? current
        : (decks[0]?.id ?? null)
    );
  }, [decks]);

  useEffect(() => {
    if (readingSearchResult) {
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [readingSearchResult]);

  function resetInputState() {
    prevLengthRef.current = 0;
    setInputValue("");
  }

  async function lookupExistingCard(
    deckId: number,
    word: string
  ): Promise<{ card: CardData; cachedResult: DictionaryItem } | null> {
    const result = await callAction<CardData>("getCardByWord", { deckId, word });
    if (!result.success || !result.data) return null;

    const card = result.data;
    const cachedResult: DictionaryItem = {
      standardForm: card.word,
      entries: card.meanings.map((meaning) => ({
        ipa: card.ipa ?? undefined,
        definition: meaning.definition,
        partOfSpeech: meaning.partOfSpeech ?? undefined,
        example: meaning.examples[0]?.example ?? "",
        exampleTranslation: meaning.examples[0]?.translation ?? undefined,
      })),
    };
    return { card, cachedResult };
  }

  const handleReadingChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const newValue = event.target.value;
    const prevLength = prevLengthRef.current;
    const newLength = newValue.length;

    if (prevLength !== 0 || newLength < 2) {
      resetInputState();
      if (newLength > 0) {
        toast.error(t("dictionary.pasteOnly"));
      }
      return;
    }

    prevLengthRef.current = newLength;
    setInputValue(newValue);

    const deckId = selectedDeckId;
    if (deckId === null) {
      toast.error(t("dictionary.selectDeckFirst"));
      resetInputState();
      return;
    }

    setProcessingState("looking-up");
    setLastResult(null);
    setReadingSearchResult(null);
    setCurrentCardId(null);

    try {
      const existing = await lookupExistingCard(deckId, newValue.trim());
      if (existing) {
        setReadingSearchResult(existing.cachedResult);
        setCurrentCardId(existing.card.id);
        toast.info(
          t("dictionary.wordAlreadyExists", {
            word: existing.card.word,
          })
        );
        setProcessingState("done");
        return;
      }

      const lookupResult = await callAction<DictionaryItem>("lookUpDictionary", {
        text: newValue.trim(),
        queryLang,
        definitionLang,
      });

      if (!lookupResult.success || !lookupResult.data) {
        handleResultMessage(lookupResult.message, t("dictionary.lookupFailed"), lookupResult.code);
        setProcessingState("error");
        return;
      }

      const lookupData = lookupResult.data;
      setReadingSearchResult(lookupData);

      setProcessingState("saving");
      const { cardType, ipa, meanings } = buildCardPayloadFromLookup(lookupData);
      const cardResult = await callRawAction<CreateCardResult>("createCard", {
        deckId,
        word: lookupData.standardForm,
        ipa,
        queryLang,
        cardType,
        meanings,
      });

      if (!cardResult.success) {
        handleResultMessage(cardResult.message, t("dictionary.saveFailed"));
        setProcessingState("error");
        return;
      }

      setCurrentCardId(cardResult.cardId ?? null);
      const deckName = decks.find((deck) => deck.id === deckId)?.name || "";
      setLastResult({ word: lookupData.standardForm, deckName });
      setProcessingState("done");
      toast.success(
        t("dictionary.savedStatus", {
          word: lookupData.standardForm,
          deckName,
        })
      );
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("dictionary.unexpectedError")
      );
      setProcessingState("error");
    } finally {
      resetInputState();
    }
  };

  const handleRequery = async () => {
    if (!readingSearchResult || !currentCardId) return;

    setIsRequerying(true);
    try {
      const result = await callAction<DictionaryItem>("lookUpDictionary", {
        text: readingSearchResult.standardForm,
        queryLang,
        definitionLang,
        forceRefresh: true,
      });

      if (!result.success || !result.data) {
        handleResultMessage(result.message, t("dictionary.relookupFailed"), result.code);
        return;
      }

      const newResult = result.data;
      const { ipa, meanings } = buildCardPayloadFromLookup(newResult);
      const updateResult = await callAction("updateCard", {
        cardId: currentCardId,
        word: newResult.standardForm,
        ipa,
        meanings,
      });

      if (!updateResult.success) {
        handleResultMessage(
          updateResult.message,
          t("dictionary.relookupFailed"),
          updateResult.code
        );
        return;
      }

      setReadingSearchResult(newResult);
      toast.success(t("dictionary.relookupSuccess"));
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("dictionary.relookupFailed")
      );
    } finally {
      setIsRequerying(false);
    }
  };

  const handleDeleteCard = async () => {
    if (!currentCardId) return;
    try {
      const result = await callAction("deleteCard", { cardId: currentCardId });
      if (result.success) {
        toast.success(t("dictionary.deleteCardSuccess"));
        setReadingSearchResult(null);
        setCurrentCardId(null);
        setProcessingState("idle");
        setLastResult(null);
      } else {
        handleResultMessage(result.message, t("dictionary.deleteCardFailed"), result.code);
      }
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("dictionary.deleteCardFailed")
      );
    }
    setShowDeleteConfirm(false);
  };

  const handleDictClick = (word: string) => {
    void navigate({
      to: "/dictionary",
      search: { q: word, ql: queryLang, dl: definitionLang },
    });
  };

  const statusDisplay = getStatusDisplay(processingState, t, lastResult);

  return (
    <>
      <div className="mb-4">
        <label className="mb-2 block text-sm font-medium text-gray-800">
          {t("dictionary.targetDeck")}
        </label>
        <Select
          value={selectedDeckId ?? ""}
          onChange={(event) => setSelectedDeckId(Number(event.target.value))}
          className="w-full"
          disabled={isProcessing}
        >
          {decks.length === 0 ? (
            <option value="">{t("dictionary.noDecks")}</option>
          ) : (
            decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name}
              </option>
            ))
          )}
        </Select>
      </div>

      <div className="mb-4">
        <Input
          ref={inputRef}
          value={inputValue}
          onChange={handleReadingChange}
          placeholder={hasDeck ? t("dictionary.pastePlaceholder") : t("dictionary.selectDeckFirst")}
          className="w-full text-lg"
          disabled={!hasDeck || isProcessing}
          rightIcon={statusDisplay.icon}
          containerClassName="w-full"
        />
      </div>

      <div className="mb-6 flex items-start justify-center gap-2 text-sm text-gray-600">
        {isProcessing && <Skeleton variant="text" className="h-4 w-32" />}
        {!isProcessing && !readingSearchResult && <span>{statusDisplay.text}</span>}
      </div>

      {readingSearchResult ? (
        <Card padding="md" className="min-h-[calc(100vh-14rem)]">
          <DictionaryResult
            result={readingSearchResult}
            isLoggedIn={isLoggedIn}
            onClickWord={handleDictClick}
            actions={
              currentCardId ? (
                <HStack align="center" gap={2} className="ml-4">
                  <IconButton
                    onClick={handleRequery}
                    disabled={isRequerying}
                    title={t("dictionary.relookup")}
                    aria-label={t("dictionary.relookup")}
                    className="rounded-full text-gray-400 hover:bg-blue-50 hover:text-blue-500"
                  >
                    <RefreshCw className={isRequerying ? "animate-spin" : ""} size={18} />
                  </IconButton>
                  <IconButton
                    onClick={() => setShowDeleteConfirm(true)}
                    title={t("dictionary.deleteCard")}
                    aria-label={t("dictionary.deleteCard")}
                    className="rounded-full text-gray-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 size={18} />
                  </IconButton>
                </HStack>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="min-h-[calc(100vh-14rem)]" />
      )}

      <Modal open={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} size="sm">
        <div className="p-4">
          <p className="mb-4 text-gray-700">{t("dictionary.deleteCardConfirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)}>
              {t("dictionary.cancel")}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDeleteCard}>
              {t("dictionary.deleteCard")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
