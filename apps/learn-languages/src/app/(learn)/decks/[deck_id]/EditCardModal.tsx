"use client";

import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { Modal } from "@goddonebianu/design-system/modal";
import { Badge } from "@goddonebianu/design-system/badge";
import { HStack } from "@goddonebianu/design-system/stack";
import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { actionUpdateCard } from "@/modules/card/card-action";
import type { ActionOutputCard } from "@/modules/card/card-action-dto";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { useMeaningsForm } from "./useMeaningsForm";
import { MeaningsEditor } from "./MeaningsEditor";

interface EditCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: ActionOutputCard | null;
  onUpdated: () => void;
}

export function EditCardModal({ isOpen, onClose, card, onUpdated }: EditCardModalProps) {
  const t = useTranslations("deck_id");
  const tCommon = useTranslations("common");
  const { handleError } = useAuthToast();

  const [word, setWord] = useState("");
  const [ipa, setIpa] = useState("");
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

  const showIpa = card?.cardType === "WORD" || card?.cardType === "PHRASE";

  useEffect(() => {
    if (card) {
      /* eslint-disable react-hooks/set-state-in-effect -- modal form state requires effect-driven sync */
      setWord(card.word);
      setIpa(card.ipa || "");
      setMeanings(
        card.meanings.length > 0
          ? card.meanings.map((m) => ({
              ...m,
              id: crypto.randomUUID(),
              examples: m.examples.map((e) => ({ ...e, id: crypto.randomUUID() })),
            }))
          : [{ partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() }]
      );
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [card, setMeanings]);

  const handleUpdate = async () => {
    if (!card) return;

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

    try {
      const result = await actionUpdateCard({
        cardId: card.id,
        word: word.trim(),
        ipa: showIpa && ipa.trim() ? ipa.trim() : null,
        meanings: validMeanings.map((m) => ({
          partOfSpeech: card.cardType === "SENTENCE" ? null : m.partOfSpeech?.trim() || null,
          definition: m.definition!.trim(),
          examples:
            card.cardType === "SENTENCE"
              ? []
              : m.examples
                  .filter((e) => e.example.trim())
                  .map((e) => ({
                    example: e.example.trim(),
                    translation: e.translation?.trim() || null,
                  })),
        })),
      });

      if (!result.success) {
        throw new Error(result.message || "Failed to update card");
      }

      onUpdated();
      onClose();
      toast.success(t("cardUpdated"));
    } catch (error) {
      handleError(error, tCommon("unknownError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!card) return null;

  const cardTypeLabel =
    card.cardType === "WORD"
      ? t("wordCard")
      : card.cardType === "PHRASE"
        ? t("phraseCard")
        : t("sentenceCard");

  return (
    <Modal open={isOpen} onClose={onClose} size="md">
      <Modal.Header>
        <Modal.Title>{t("updateCard")}</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <HStack gap={2} className="text-sm text-gray-500">
          <Badge>{t("card")}</Badge>
          <Badge variant="info">{cardTypeLabel}</Badge>
          <Badge>{card.queryLang}</Badge>
        </HStack>

        <Field label={card.cardType === "SENTENCE" ? t("sentence") : t("word")} required>
          <Input value={word} onChange={(e) => setWord(e.target.value)} className="w-full" />
        </Field>

        {showIpa && (
          <Field label={t("ipa")}>
            <Input
              value={ipa}
              onChange={(e) => setIpa(e.target.value)}
              className="w-full"
              placeholder={t("ipaPlaceholder")}
            />
          </Field>
        )}

        <div>
          <MeaningsEditor
            meanings={meanings}
            cardType={card.cardType}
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
        <Button variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button variant="default" onClick={handleUpdate} loading={isSubmitting}>
          {isSubmitting ? t("updating") : t("update")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
