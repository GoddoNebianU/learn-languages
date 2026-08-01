"use client";

import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { Select } from "@goddonebianu/design-system/select";
import { Modal } from "@goddonebianu/design-system/modal";
import { HStack } from "@goddonebianu/design-system/stack";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { actionCreateCard } from "@/modules/card/card-action";
import type { CardType } from "@/modules/card/card-action-dto";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { useMeaningsForm } from "./useMeaningsForm";
import { MeaningsEditor } from "./MeaningsEditor";

const QUERY_LANGUAGES = [
  { value: "en", label: "english" as const },
  { value: "zh", label: "chinese" as const },
  { value: "ja", label: "japanese" as const },
  { value: "ko", label: "korean" as const },
] as const;

interface AddCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  deckId: number;
  onAdded: () => void;
}

export function AddCardModal({ isOpen, onClose, deckId, onAdded }: AddCardModalProps) {
  const t = useTranslations("deck_id");
  const tCommon = useTranslations("common");
  const { handleError, handleResultMessage } = useAuthToast();

  const [cardType, setCardType] = useState<CardType>("WORD");
  const [word, setWord] = useState("");
  const [ipa, setIpa] = useState("");
  const [queryLang, setQueryLang] = useState("en");
  const [customQueryLang, setCustomQueryLang] = useState("");
  const {
    meanings,
    setMeanings,
    addMeaning,
    removeMeaning,
    updateMeaning,
    addExample,
    removeExample,
    updateExample,
  } = useMeaningsForm();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showIpa = cardType === "WORD" || cardType === "PHRASE";

  const resetForm = () => {
    setCardType("WORD");
    setWord("");
    setIpa("");
    setQueryLang("en");
    setCustomQueryLang("");
    setMeanings([{ partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() }]);
  };

  const handleAdd = () => {
    if (!word.trim()) {
      toast.error(t("wordRequired"));
      return;
    }

    const validMeanings = meanings.filter((m) => m.definition?.trim());
    if (validMeanings.length === 0) {
      toast.error(t("definitionRequired"));
      return;
    }

    setIsSubmitting(true);

    const effectiveQueryLang = customQueryLang.trim() || queryLang;

    actionCreateCard({
      deckId,
      word: word.trim(),
      ipa: showIpa && ipa.trim() ? ipa.trim() : null,
      queryLang: effectiveQueryLang,
      cardType,
      meanings: validMeanings.map((m) => ({
        partOfSpeech: cardType === "SENTENCE" ? null : m.partOfSpeech?.trim() || null,
        definition: m.definition!.trim(),
        examples:
          cardType === "SENTENCE"
            ? []
            : m.examples
                .filter((e) => e.example.trim())
                .map((e) => ({
                  example: e.example.trim(),
                  translation: e.translation?.trim() || null,
                })),
      })),
    })
      .then((cardResult) => {
        if (!cardResult.success) {
          handleResultMessage(cardResult.message, t("createCardFailed"));
          return;
        }
        onAdded();
        setWord("");
        setIpa("");
        setMeanings([
          { partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() },
        ]);
        toast.success(t("cardAdded"));
      })
      .catch((error: unknown) => {
        handleError(error, tCommon("unknownError"));
      });

    setTimeout(() => setIsSubmitting(false), 1000);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal open={isOpen} onClose={handleClose} size="md">
      <Modal.Header>
        <Modal.Title>{t("addNewCard")}</Modal.Title>
        <Modal.CloseButton onClick={handleClose} />
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <div className="pt-4">
          <HStack gap={3}>
            <Field label={t("cardType")} className="flex-1">
              <Select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as CardType)}
                className="w-full"
              >
                <option value="WORD">{t("wordCard")}</option>
                <option value="PHRASE">{t("phraseCard")}</option>
                <option value="SENTENCE">{t("sentenceCard")}</option>
              </Select>
            </Field>
          </HStack>
        </div>
        <div className="border-t border-gray-100 pt-4"></div>

        <div className="pt-4">
          <label className="mb-2 block text-sm font-medium text-gray-800">{t("queryLang")}</label>
          <HStack gap={2} className="flex-wrap">
            {QUERY_LANGUAGES.map((lang) => (
              <Button
                key={lang.value}
                variant="secondary"
                selected={!customQueryLang && queryLang === lang.value}
                onClick={() => {
                  setQueryLang(lang.value);
                  setCustomQueryLang("");
                }}
                size="sm"
              >
                {t(lang.label)}
              </Button>
            ))}
            <Input
              value={customQueryLang}
              onChange={(e) => setCustomQueryLang(e.target.value)}
              placeholder={t("enterLanguageName")}
              className="w-auto min-w-[100px] flex-1"
              size="sm"
            />
          </HStack>
        </div>

        <Field
          label={cardType === "SENTENCE" ? t("sentence") : t("word")}
          required
          className="border-t border-gray-100 pt-4"
        >
          <Input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className="w-full"
            placeholder={cardType === "SENTENCE" ? t("sentencePlaceholder") : t("wordPlaceholder")}
          />
        </Field>

        {showIpa && (
          <Field label={t("ipa")} className="border-t border-gray-100 pt-4">
            <Input
              value={ipa}
              onChange={(e) => setIpa(e.target.value)}
              className="w-full"
              placeholder={t("ipaPlaceholder")}
            />
          </Field>
        )}

        <div className="border-t border-gray-100 pt-4">
          <MeaningsEditor
            meanings={meanings}
            cardType={cardType}
            addMeaning={addMeaning}
            removeMeaning={removeMeaning}
            updateMeaning={updateMeaning}
            addExample={addExample}
            removeExample={removeExample}
            updateExample={updateExample}
          />
        </div>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={handleClose}>
          {t("cancel")}
        </Button>
        <Button variant="default" onClick={handleAdd} loading={isSubmitting}>
          {isSubmitting ? t("adding") : t("add")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
