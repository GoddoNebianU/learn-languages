/**
 * Translator page.
 *
 * Two panes: source (text, IPA, TTS, copy) and target (translation, IPA, TTS,
 * copy), language chips plus free-text overrides, and a save-as-card modal.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";

import { PageHeader } from "@/components/page-header";
import { SpeakButtons } from "@/components/ui/speak-buttons";
import type { CardType } from "@/features/cards/types";
import { useAudioPlayer } from "@/hooks/use-audio-player";
import { useMyDecks } from "@/hooks/use-my-decks";
import { useCapabilities, useSession } from "@/lib/queries";
import { useAuthToast } from "@/lib/use-auth-toast";
import { callAction } from "@/lib/api";
import { callRawAction } from "@/lib/action-raw";
import { formatIpaDisplay } from "@/lib/ipa";
import type { CreateCardResult, TranslationResult } from "@/lib/lang-types";
import { DEFAULT_TTS_VOICE } from "@/lib/preferences";

import { SaveCardModal } from "./save-card-modal";

interface LastTranslation {
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export function TranslatorClient() {
  const { t } = useTranslation();
  const session = useSession();
  const capabilities = useCapabilities();
  const noSignup = !capabilities.signup;
  const isLoggedIn = noSignup || session.user !== null;
  const decks = useMyDecks(isLoggedIn);

  const [inputText, setInputText] = useState("");
  const [sourceLanguage, setSourceLanguage] = useState("Auto");
  const [targetLanguage, setTargetLanguage] = useState("Chinese");
  const [customSourceLanguage, setCustomSourceLanguage] = useState("");
  const [customTargetLanguage, setCustomTargetLanguage] = useState("");
  const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [lastTranslation, setLastTranslation] = useState<LastTranslation | null>(null);

  const { speak, isLoading: isTtsLoading } = useAudioPlayer();
  const { handleResultMessage, showLoginToast, handleError } = useAuthToast();

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveDeckId, setSaveDeckId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (decks.length === 0) return;
    setSaveDeckId((current) =>
      current !== undefined && decks.some((deck) => deck.id === current) ? current : decks[0]?.id
    );
  }, [decks]);

  const tts = async (text: string, forceRefresh = false) => {
    if (!isLoggedIn) {
      showLoginToast();
      return;
    }
    try {
      await speak(text, DEFAULT_TTS_VOICE, forceRefresh);
    } catch (error) {
      handleError(error, t("translator.audioFailed"));
    }
  };

  const translate = async () => {
    if (processing) return;
    setProcessing(true);

    const sourceText = inputText;
    const effectiveSourceLanguage = customSourceLanguage.trim() || sourceLanguage;
    const effectiveTargetLanguage = customTargetLanguage.trim() || targetLanguage;

    const forceRetranslate =
      lastTranslation?.sourceText === sourceText &&
      lastTranslation.sourceLanguage === effectiveSourceLanguage &&
      lastTranslation.targetLanguage === effectiveTargetLanguage;

    try {
      const result = await callAction<TranslationResult>("translateText", {
        sourceText,
        targetLanguage: effectiveTargetLanguage,
        forceRetranslate,
        needIpa: true,
        sourceLanguage: effectiveSourceLanguage === "Auto" ? undefined : effectiveSourceLanguage,
      });

      if (result.success && result.data) {
        setTranslationResult(result.data);
        setLastTranslation({
          sourceText,
          sourceLanguage: effectiveSourceLanguage,
          targetLanguage: effectiveTargetLanguage,
        });
      } else {
        handleResultMessage(result.message, t("translator.translationFailed"), result.code);
      }
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("translator.translationFailed")
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveCard = async () => {
    if (!isLoggedIn) {
      toast.error(t("translator.pleaseLogin"));
      return;
    }
    if (decks.length === 0) {
      toast.error(t("translator.pleaseCreateDeck"));
      return;
    }
    if (!lastTranslation?.sourceText || !translationResult?.translatedText) {
      toast.error(t("translator.noTranslationToSave"));
      return;
    }

    const deckId = saveDeckId ?? decks[0]?.id;
    if (!deckId) {
      toast.error(t("translator.noDeckSelected"));
      return;
    }

    setIsSaving(true);
    try {
      const sourceText = lastTranslation.sourceText;
      const hasSpaces = sourceText.includes(" ");
      let cardType: CardType = "WORD";
      if (!translationResult.sourceIpa) {
        cardType = "SENTENCE";
      } else if (hasSpaces) {
        cardType = "PHRASE";
      }

      const result = await callRawAction<CreateCardResult>("createCard", {
        deckId,
        word: sourceText,
        ipa: translationResult.sourceIpa || null,
        queryLang: lastTranslation.sourceLanguage,
        cardType,
        meanings: [
          {
            partOfSpeech: null,
            definition: translationResult.translatedText,
            examples: [],
          },
        ],
      });

      if (!result.success) {
        handleResultMessage(result.message, t("translator.saveFailed"));
        return;
      }

      const deckName = decks.find((deck) => deck.id === deckId)?.name ?? "";
      toast.success(
        t("translator.savedToDeck", {
          deckName,
        })
      );
      setShowSaveModal(false);
    } catch (error) {
      handleResultMessage(
        error instanceof Error ? error.message : undefined,
        t("translator.saveFailed")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("common.copied"));
    } catch {
      toast.error(t("common.copyFailed"));
    }
  };

  return (
    <>
      <PageHeader title={t("translator.title")} subtitle={t("translator.description")} />

      <div className="flex flex-col gap-2 md:flex-row md:justify-between">
        <div className="flex w-full flex-col-reverse gap-2 md:w-1/2">
          <div className="h-auto min-h-48 w-full rounded-lg border border-gray-200 p-2">
            <Textarea
              className="h-auto min-h-32 w-full resize-none"
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
              onKeyDown={(event) => {
                if (event.ctrlKey && event.key === "Enter") void translate();
              }}
            />
            <div className="ipa h-auto w-full overflow-auto text-gray-600">
              {translationResult?.sourceIpa ? formatIpaDisplay(translationResult.sourceIpa) : ""}
            </div>
            <div className="flex h-auto w-full items-center justify-end">
              <IconButton
                onClick={() => void copyText(inputText)}
                aria-label={t("common.copy")}
                title={t("common.copy")}
              >
                <Copy size={16} />
              </IconButton>
              <SpeakButtons
                text={inputText}
                playOrReplay={(text) => tts(text, false)}
                regenerate={(text) => tts(text, true)}
                isLoading={isTtsLoading}
                isLoggedIn={isLoggedIn}
                onError={(error) => handleError(error, t("translator.audioFailed"))}
              />
            </div>
          </div>
          <div className="flex w-full items-center gap-1 overflow-hidden">
            <Button
              variant="secondary"
              selected={!customSourceLanguage && sourceLanguage === "Auto"}
              onClick={() => {
                setSourceLanguage("Auto");
                setCustomSourceLanguage("");
              }}
              className="shrink-0"
            >
              {t("translator.auto")}
            </Button>
            <Button
              variant="secondary"
              selected={!customSourceLanguage && sourceLanguage === "Chinese"}
              onClick={() => {
                setSourceLanguage("Chinese");
                setCustomSourceLanguage("");
              }}
              className="shrink-0"
            >
              {t("translator.chinese")}
            </Button>
            <Button
              variant="secondary"
              selected={!customSourceLanguage && sourceLanguage === "English"}
              onClick={() => {
                setSourceLanguage("English");
                setCustomSourceLanguage("");
              }}
              className="shrink-0"
            >
              {t("translator.english")}
            </Button>
            <Input
              variant="bordered"
              size="sm"
              value={customSourceLanguage}
              onChange={(event) => setCustomSourceLanguage(event.target.value)}
              placeholder={t("translator.customLanguage")}
              className="max-w-full min-w-[80px]"
            />
          </div>
        </div>

        <div className="flex w-full flex-col-reverse gap-2 md:w-1/2">
          <div className="h-auto min-h-48 w-full rounded-lg border border-gray-200 p-2">
            <div className="h-auto min-h-32 w-full overflow-y-auto">
              {translationResult?.translatedText || ""}
            </div>
            <div className="ipa h-auto w-full overflow-y-auto text-gray-600">
              {translationResult?.targetIpa ? formatIpaDisplay(translationResult.targetIpa) : ""}
            </div>
            <div className="flex h-auto w-full items-center justify-end">
              <IconButton
                onClick={() => void copyText(translationResult?.translatedText || "")}
                aria-label={t("common.copy")}
                title={t("common.copy")}
              >
                <Copy size={16} />
              </IconButton>
              {translationResult && (
                <SpeakButtons
                  text={translationResult.translatedText}
                  playOrReplay={(text) => tts(text, false)}
                  regenerate={(text) => tts(text, true)}
                  isLoading={isTtsLoading}
                  isLoggedIn={isLoggedIn}
                  onError={(error) => handleError(error, t("translator.audioFailed"))}
                />
              )}
            </div>
          </div>
          <div className="flex w-full items-center gap-1 overflow-hidden">
            <Button
              variant="secondary"
              selected={!customTargetLanguage && targetLanguage === "Chinese"}
              onClick={() => {
                setTargetLanguage("Chinese");
                setCustomTargetLanguage("");
              }}
              className="shrink-0"
            >
              {t("translator.chinese")}
            </Button>
            <Button
              variant="secondary"
              selected={!customTargetLanguage && targetLanguage === "English"}
              onClick={() => {
                setTargetLanguage("English");
                setCustomTargetLanguage("");
              }}
              className="shrink-0"
            >
              {t("translator.english")}
            </Button>
            <Input
              variant="bordered"
              size="sm"
              value={customTargetLanguage}
              onChange={(event) => setCustomTargetLanguage(event.target.value)}
              placeholder={t("translator.customLanguage")}
              className="max-w-full min-w-[80px]"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-4">
        <Button
          variant="default"
          onClick={() => void translate()}
          disabled={processing}
          size="lg"
          className="text-xl"
        >
          {t("translator.translate")}
        </Button>
        {translationResult && isLoggedIn && decks.length > 0 && (
          <IconButton
            className="rounded-full"
            onClick={() => setShowSaveModal(true)}
            title={t("translator.saveAsCard")}
            aria-label={t("translator.saveAsCard")}
          >
            <Plus size={20} />
          </IconButton>
        )}
      </div>

      <SaveCardModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        decks={decks}
        deckId={saveDeckId}
        onDeckIdChange={setSaveDeckId}
        sourceText={lastTranslation?.sourceText}
        translatedText={translationResult?.translatedText}
        onSave={handleSaveCard}
        isSaving={isSaving}
      />
    </>
  );
}
