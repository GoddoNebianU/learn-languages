import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";
import { Select } from "@goddonebianu/design-system/select";
import { HStack } from "@goddonebianu/design-system/stack";

import { callAction } from "@/lib/api";
import { useAuthToast } from "@/lib/use-auth-toast";
import { cardTypeSchema, type CardType } from "@/features/cards/types";
import { useMeaningsForm } from "@/features/cards/hooks/use-meanings-form";
import { MeaningsEditor } from "@/features/cards/components/meanings-editor";

const QUERY_LANGUAGES = [
  { value: "en", label: "deck_id.english" },
  { value: "zh", label: "deck_id.chinese" },
  { value: "ja", label: "deck_id.japanese" },
  { value: "ko", label: "deck_id.korean" },
] as const;

interface AddCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  deckId: number;
  onAdded: () => void;
}

export function AddCardModal({ isOpen, onClose, deckId, onAdded }: AddCardModalProps) {
  const { t } = useTranslation();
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

  const handleAdd = async () => {
    if (!word.trim()) {
      toast.error(t("deck_id.wordRequired"));
      return;
    }

    const validMeanings = meanings.filter((meaning) => meaning.definition?.trim());
    if (validMeanings.length === 0) {
      toast.error(t("deck_id.definitionRequired"));
      return;
    }

    setIsSubmitting(true);
    const effectiveQueryLang = customQueryLang.trim() || queryLang;

    try {
      const result = await callAction("createCard", {
        deckId,
        word: word.trim(),
        ipa: showIpa && ipa.trim() ? ipa.trim() : null,
        queryLang: effectiveQueryLang,
        cardType,
        meanings: validMeanings.map((meaning) => ({
          partOfSpeech: cardType === "SENTENCE" ? null : meaning.partOfSpeech?.trim() || null,
          definition: meaning.definition.trim(),
          examples:
            cardType === "SENTENCE"
              ? []
              : meaning.examples
                  .filter((example) => example.example.trim())
                  .map((example) => ({
                    example: example.example.trim(),
                    translation: example.translation?.trim() || null,
                  })),
        })),
      });

      if (!result.success) {
        handleResultMessage(result.message, t("deck_id.createCardFailed"));
        return;
      }

      onAdded();
      setWord("");
      setIpa("");
      setMeanings([{ partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() }]);
      toast.success(t("deck_id.cardAdded"));
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal open={isOpen} onClose={handleClose} size="md">
      <Modal.Header>
        <Modal.Title>{t("deck_id.addNewCard")}</Modal.Title>
        <Modal.CloseButton onClick={handleClose} />
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <div className="pt-4">
          <HStack gap={3}>
            <Field label={t("deck_id.cardType")} className="flex-1">
              <Select
                value={cardType}
                onChange={(event) => {
                  const next = cardTypeSchema.safeParse(event.target.value);
                  if (next.success) setCardType(next.data);
                }}
                className="w-full"
              >
                <option value="WORD">{t("deck_id.wordCard")}</option>
                <option value="PHRASE">{t("deck_id.phraseCard")}</option>
                <option value="SENTENCE">{t("deck_id.sentenceCard")}</option>
              </Select>
            </Field>
          </HStack>
        </div>
        <div className="border-t border-gray-100 pt-4"></div>

        <div className="pt-4">
          <label className="mb-2 block text-sm font-medium text-gray-800">
            {t("deck_id.queryLang")}
          </label>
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
              onChange={(event) => setCustomQueryLang(event.target.value)}
              placeholder={t("deck_id.enterLanguageName")}
              className="w-auto min-w-[100px] flex-1"
              size="sm"
            />
          </HStack>
        </div>

        <Field
          label={cardType === "SENTENCE" ? t("deck_id.sentence") : t("deck_id.word")}
          required
          className="border-t border-gray-100 pt-4"
        >
          <Input
            value={word}
            onChange={(event) => setWord(event.target.value)}
            className="w-full"
            placeholder={
              cardType === "SENTENCE"
                ? t("deck_id.sentencePlaceholder")
                : t("deck_id.wordPlaceholder")
            }
          />
        </Field>

        {showIpa && (
          <Field label={t("deck_id.ipa")} className="border-t border-gray-100 pt-4">
            <Input
              value={ipa}
              onChange={(event) => setIpa(event.target.value)}
              className="w-full"
              placeholder={t("deck_id.ipaPlaceholder")}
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
          {t("deck_id.cancel")}
        </Button>
        <Button variant="default" onClick={() => void handleAdd()} loading={isSubmitting}>
          {isSubmitting ? t("deck_id.adding") : t("deck_id.add")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
