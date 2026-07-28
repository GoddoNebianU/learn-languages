"use client";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { Select } from "@goddonebianu/design-system/select";
import { Modal } from "@goddonebianu/design-system/modal";
import { IMAGES } from "@/config/images";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { DEFAULT_TTS_VOICE } from "@/shared/constants/preferences";
import { useAuthToast } from "@/hooks/useAuthToast";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { actionTranslateText } from "@/modules/translator/translator-action";
import { actionCreateCard } from "@/modules/card/card-action";
import { actionGetMyDecks } from "@/modules/deck/deck-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";
import type { CardType } from "@/modules/card/card-action-dto";
import { toast } from "sonner";
import { TSharedTranslationResult } from "@/shared/types/translator-type";
import { Plus } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatIpaDisplay } from "@/utils/string";

export function TranslatorClient() {
  const t = useTranslations("translator");

  const taref = useRef<HTMLTextAreaElement>(null);
  const [inputText, setInputText] = useState("");
  const [sourceLanguage, setSourceLanguage] = useState<string>("Auto");
  const [targetLanguage, setTargetLanguage] = useState<string>("Chinese");
  const [customSourceLanguage, setCustomSourceLanguage] = useState<string>("");
  const [customTargetLanguage, setCustomTargetLanguage] = useState<string>("");
  const [translationResult, setTranslationResult] = useState<TSharedTranslationResult | null>(null);
  const [needIpa, setNeedIpa] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [lastTranslation, setLastTranslation] = useState<{
    sourceText: string;
    sourceLanguage: string;
    targetLanguage: string;
  } | null>(null);
  const { speak, isLoading: isTtsLoading } = useAudioPlayer();
  const { handleResultMessage, showLoginToast, handleError } = useAuthToast();

  const { data: session } = authClient.useSession();
  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));
  const isLoggedIn = noSignup || !!session?.user?.id;
  const [decks, setDecks] = useState<ActionOutputDeck[]>([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    actionGetMyDecks()
      .then((result) => {
        if (result.success && result.data) {
          setDecks(result.data);
        }
      })
      .catch(() => {});
  }, [isLoggedIn]);

  const tts = async (text: string, forceRefresh = false) => {
    if (!isLoggedIn) {
      showLoginToast();
      return;
    }
    try {
      await speak(text, DEFAULT_TTS_VOICE, forceRefresh);
    } catch (error) {
      handleError(error, t("audioFailed"));
    }
  };

  const translate = async () => {
    if (!taref.current || processing) return;

    setProcessing(true);

    const sourceText = inputText;
    const effectiveSourceLanguage = customSourceLanguage.trim() || sourceLanguage;
    const effectiveTargetLanguage = customTargetLanguage.trim() || targetLanguage;

    // 判断是否需要强制重新翻译
    const forceRetranslate =
      lastTranslation?.sourceText === sourceText &&
      lastTranslation?.sourceLanguage === effectiveSourceLanguage &&
      lastTranslation?.targetLanguage === effectiveTargetLanguage;

    try {
      const result = await actionTranslateText({
        sourceText,
        targetLanguage: effectiveTargetLanguage,
        forceRetranslate,
        needIpa,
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
        handleResultMessage(result.message, t("translationFailed"));
      }
    } catch {
      toast.error(t("translationFailed"));
    } finally {
      setProcessing(false);
    }
  };

  const handleSaveCard = async () => {
    if (!isLoggedIn) {
      toast.error(t("pleaseLogin"));
      return;
    }
    if (decks.length === 0) {
      toast.error(t("pleaseCreateDeck"));
      return;
    }
    if (!lastTranslation?.sourceText || !translationResult?.translatedText) {
      toast.error(t("noTranslationToSave"));
      return;
    }

    const deckSelect = document.getElementById("deck-select-translator") as HTMLSelectElement;
    const deckId = deckSelect?.value ? Number(deckSelect.value) : decks[0]?.id;

    if (!deckId) {
      toast.error(t("noDeckSelected"));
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

      await actionCreateCard({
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

      const deckName = decks.find((d) => d.id === deckId)?.name ?? "";
      toast.success(t("savedToDeck", { deckName }));
      setShowSaveModal(false);
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("description")} />

      <div className="flex flex-col gap-2 md:flex-row md:justify-between">
        <div className="flex w-full flex-col-reverse gap-2 md:w-1/2">
          <div className="h-auto min-h-48 w-full rounded-lg border border-gray-200 p-2">
            <Textarea
              className="h-auto min-h-32 w-full resize-none"
              ref={taref}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.ctrlKey && e.key === "Enter") translate();
              }}
            />
            <div className="ipa h-auto w-full overflow-auto text-gray-600">
              {translationResult?.sourceIpa ? formatIpaDisplay(translationResult.sourceIpa) : ""}
            </div>
            <div className="flex h-auto w-full items-center justify-end">
              <IconButton
                iconSrc={IMAGES.copy_all}
                iconAlt="copy"
                onClick={async () => {
                  await navigator.clipboard.writeText(inputText);
                }}
              ></IconButton>
              <SpeakButtons
                text={inputText}
                playOrReplay={(text) => tts(text, false)}
                regenerate={(text) => tts(text, true)}
                isLoading={isTtsLoading}
                isLoggedIn={isLoggedIn}
                onError={(error) => handleError(error, t("audioFailed"))}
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
              {t("auto")}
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
              {t("chinese")}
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
              {t("english")}
            </Button>
            <Input
              variant="bordered"
              size="sm"
              value={customSourceLanguage}
              onChange={(e) => setCustomSourceLanguage(e.target.value)}
              placeholder={t("customLanguage")}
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
                iconSrc={IMAGES.copy_all}
                iconAlt="copy"
                onClick={async () => {
                  await navigator.clipboard.writeText(translationResult?.translatedText || "");
                }}
              ></IconButton>
              {translationResult && (
                <SpeakButtons
                  text={translationResult.translatedText}
                  playOrReplay={(text) => tts(text, false)}
                  regenerate={(text) => tts(text, true)}
                  isLoading={isTtsLoading}
                  isLoggedIn={isLoggedIn}
                  onError={(error) => handleError(error, t("audioFailed"))}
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
              {t("chinese")}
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
              {t("english")}
            </Button>
            <Input
              variant="bordered"
              size="sm"
              value={customTargetLanguage}
              onChange={(e) => setCustomTargetLanguage(e.target.value)}
              placeholder={t("customLanguage")}
              className="max-w-full min-w-[80px]"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-4">
        <Button
          variant="default"
          onClick={translate}
          disabled={processing}
          size="lg"
          className="text-xl"
        >
          {t("translate")}
        </Button>
        {translationResult && isLoggedIn && decks.length > 0 && (
          <IconButton
            className="rounded-full"
            onClick={() => setShowSaveModal(true)}
            title={t("saveAsCard")}
          >
            <Plus size={20} />
          </IconButton>
        )}
      </div>

      <Modal open={showSaveModal} onClose={() => setShowSaveModal(false)} size="sm">
        <div className="p-6">
          <h2 className="mb-4 text-xl font-semibold">{t("saveAsCard")}</h2>
          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {t("selectDeck")}
            </label>
            <Select id="deck-select-translator" className="w-full">
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="mb-4 rounded bg-gray-50 p-3 text-sm">
            <div className="mb-1 font-medium">{t("front")}:</div>
            <div className="mb-2 text-gray-700">{lastTranslation?.sourceText}</div>
            <div className="mb-1 font-medium">{t("back")}:</div>
            <div className="text-gray-700">{translationResult?.translatedText}</div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowSaveModal(false)}>
              {t("cancel")}
            </Button>
            <Button variant="default" onClick={handleSaveCard} loading={isSaving}>
              {t("save")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
