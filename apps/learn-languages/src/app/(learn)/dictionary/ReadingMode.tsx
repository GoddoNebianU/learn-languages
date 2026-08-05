"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { DictionaryResult } from "./DictionaryResult";
import { useAuthToast } from "@/hooks/useAuthToast";
import { actionLookUpDictionary } from "@/modules/dictionary/dictionary-action";
import {
  actionGetCardByWord,
  actionCreateCard,
  actionUpdateCard,
  actionDeleteCard,
} from "@/modules/card/card-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";
import type { TSharedItem } from "@/shared/types/dictionary-type";
import { Input } from "@goddonebianu/design-system/input";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Select } from "@goddonebianu/design-system/select";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack } from "@goddonebianu/design-system/stack";
import { Modal } from "@goddonebianu/design-system/modal";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { RefreshCw, Trash2, ClipboardPaste, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { buildCardPayloadFromLookup, buildDictionaryUrl } from "@/utils/dictionary";
interface ReadingModeProps {
  queryLang: string;
  definitionLang: string;
  decks: ActionOutputDeck[];
  isLoggedIn: boolean;
}
type ProcessingState = "idle" | "looking-up" | "saving" | "done" | "error";
export function ReadingMode({ queryLang, definitionLang, decks, isLoggedIn }: ReadingModeProps) {
  const t = useTranslations("dictionary");
  const router = useRouter();
  const { handleResultMessage } = useAuthToast();
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(
    decks.length > 0 ? decks[0].id : null
  );
  const [inputValue, setInputValue] = useState("");
  const [processingState, setProcessingState] = useState<ProcessingState>("idle");
  const [lastResult, setLastResult] = useState<{ word: string; deckName: string } | null>(null);
  const [readingSearchResult, setReadingSearchResult] = useState<TSharedItem | null>(null);
  const [currentCardId, setCurrentCardId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isRequerying, setIsRequerying] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const prevLengthRef = useRef(0);

  const hasDeck = selectedDeckId !== null;
  const isProcessing = processingState === "looking-up" || processingState === "saving";

  useEffect(() => {
    if (readingSearchResult) {
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [readingSearchResult]);

  function resetInputState() {
    prevLengthRef.current = 0;
    setInputValue("");
  }

  async function lookupExistingCard(deckId: number, word: string) {
    const result = await actionGetCardByWord({ deckId, word });
    if (!result.success || !result.data) return null;
    const card = result.data;
    const cachedResult: TSharedItem = {
      standardForm: card.word,
      entries: card.meanings.map((m) => ({
        ipa: card.ipa ?? undefined,
        definition: m.definition,
        partOfSpeech: m.partOfSpeech ?? undefined,
        example: m.examples[0]?.example ?? "",
        exampleTranslation: m.examples[0]?.translation ?? undefined,
      })),
    };
    return { card, cachedResult };
  }

  function getStatusDisplay(state: ProcessingState): { icon: React.ReactNode; text: string } {
    switch (state) {
      case "looking-up":
        return {
          icon: <Spinner size={20} className="text-primary-500" aria-label={t("lookingUp")} />,
          text: t("lookingUp"),
        };
      case "saving":
        return {
          icon: <Spinner size={20} className="text-primary-500" aria-label={t("saving")} />,
          text: t("saving"),
        };
      case "done":
        return {
          icon: <CheckCircle2 className="h-5 w-5 text-green-500" />,
          text: lastResult
            ? t("savedStatus", { word: lastResult.word, deckName: lastResult.deckName })
            : "",
        };
      case "error":
        return {
          icon: <AlertCircle className="h-5 w-5 text-red-500" />,
          text: t("saveFailed"),
        };
      default:
        return {
          icon: <ClipboardPaste className="h-5 w-5 text-gray-400" />,
          text: t("pasteHint"),
        };
    }
  }

  const handleReadingChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    const prevLength = prevLengthRef.current;
    const newLength = newValue.length;

    if (prevLength !== 0 || newLength < 2) {
      resetInputState();
      if (newLength > 0) {
        toast.error(t("pasteOnly"));
      }
      return;
    }

    prevLengthRef.current = newLength;
    setInputValue(newValue);

    if (!hasDeck) {
      toast.error(t("selectDeckFirst"));
      resetInputState();
      return;
    }

    setProcessingState("looking-up");
    setLastResult(null);
    setReadingSearchResult(null);
    setCurrentCardId(null);

    try {
      const existing = await lookupExistingCard(selectedDeckId!, newValue.trim());
      if (existing) {
        setReadingSearchResult(existing.cachedResult);
        setCurrentCardId(existing.card.id);
        toast.info(t("wordAlreadyExists", { word: existing.card.word }));
        setProcessingState("done");
        return;
      }

      const lookupResult = await actionLookUpDictionary({
        text: newValue.trim(),
        queryLang,
        definitionLang,
      });

      if (!lookupResult.success || !lookupResult.data) {
        handleResultMessage(lookupResult.message, t("lookupFailed"));
        setProcessingState("error");
        return;
      }

      const lookupData = lookupResult.data;
      setReadingSearchResult(lookupData);

      setProcessingState("saving");
      const { cardType, ipa, meanings } = buildCardPayloadFromLookup(lookupData);

      const cardResult = await actionCreateCard({
        deckId: selectedDeckId!,
        word: lookupData.standardForm,
        ipa,
        queryLang,
        cardType,
        meanings,
      });

      if (!cardResult.success) {
        handleResultMessage(cardResult.message, t("saveFailed"));
        setProcessingState("error");
        return;
      }

      setCurrentCardId(cardResult.cardId ?? null);
      const deckName = decks.find((d) => d.id === selectedDeckId)?.name || "";
      setLastResult({ word: lookupData.standardForm, deckName });
      setProcessingState("done");
      toast.success(t("savedStatus", { word: lookupData.standardForm, deckName }));
    } catch {
      toast.error(t("unexpectedError"));
      setProcessingState("error");
    } finally {
      resetInputState();
    }
  };

  const handleRequery = async () => {
    if (!readingSearchResult || !currentCardId) return;

    setIsRequerying(true);
    try {
      const result = await actionLookUpDictionary({
        text: readingSearchResult.standardForm,
        queryLang,
        definitionLang,
        forceRefresh: true,
      });

      if (!result.success || !result.data) {
        handleResultMessage(result.message, t("relookupFailed"));
        return;
      }

      const newResult = result.data;
      const { ipa, meanings } = buildCardPayloadFromLookup(newResult);

      const updateResult = await actionUpdateCard({
        cardId: currentCardId,
        word: newResult.standardForm,
        ipa,
        meanings,
      });

      if (!updateResult.success) {
        handleResultMessage(updateResult.message, t("relookupFailed"));
        return;
      }

      setReadingSearchResult(newResult);
      toast.success(t("relookupSuccess"));
    } catch {
      toast.error(t("relookupFailed"));
    } finally {
      setIsRequerying(false);
    }
  };

  const handleDeleteCard = async () => {
    if (!currentCardId) return;
    try {
      const result = await actionDeleteCard({ cardId: currentCardId });
      if (result.success) {
        toast.success(t("deleteCardSuccess"));
        setReadingSearchResult(null);
        setCurrentCardId(null);
        setProcessingState("idle");
        setLastResult(null);
      } else {
        handleResultMessage(result.message, t("deleteCardFailed"));
      }
    } catch {
      toast.error(t("deleteCardFailed"));
    }
    setShowDeleteConfirm(false);
  };

  const handleDictClick = (word: string) => {
    router.push(buildDictionaryUrl(word, queryLang, definitionLang));
  };

  const statusDisplay = getStatusDisplay(processingState);

  return (
    <>
      <div className="mb-4">
        <label className="mb-2 block text-sm font-medium text-gray-800">{t("targetDeck")}</label>
        <Select
          value={selectedDeckId ?? ""}
          onChange={(e) => setSelectedDeckId(Number(e.target.value))}
          className="w-full"
          disabled={isProcessing}
        >
          {decks.length === 0 ? (
            <option value="">{t("noDecks")}</option>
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
          placeholder={hasDeck ? t("pastePlaceholder") : t("selectDeckFirst")}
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
                    title={t("relookup")}
                    className="rounded-full text-gray-400 hover:bg-blue-50 hover:text-blue-500"
                  >
                    <RefreshCw className={isRequerying ? "animate-spin" : ""} size={18} />
                  </IconButton>
                  <IconButton
                    onClick={() => setShowDeleteConfirm(true)}
                    title={t("deleteCard")}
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
          <p className="mb-4 text-gray-700">{t("deleteCardConfirm")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)}>
              {t("cancel")}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDeleteCard}>
              {t("deleteCard")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
