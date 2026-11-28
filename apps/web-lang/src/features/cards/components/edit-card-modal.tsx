import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";
import { HStack } from "@goddonebianu/design-system/stack";

import { callAction } from "@/lib/api";
import { useAuthToast } from "@/lib/use-auth-toast";
import type { Card } from "@/features/cards/types";
import { useMeaningsForm } from "@/features/cards/hooks/use-meanings-form";
import { MeaningsEditor } from "@/features/cards/components/meanings-editor";

interface EditCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: Card | null;
  onUpdated: () => void;
}

export function EditCardModal({ isOpen, onClose, card, onUpdated }: EditCardModalProps) {
  const { t } = useTranslation();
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
    if (!card) return;
    setWord(card.word);
    setIpa(card.ipa || "");
    setMeanings(
      card.meanings.length > 0
        ? card.meanings.map((meaning) => ({
            ...meaning,
            id: crypto.randomUUID(),
            examples: meaning.examples.map((example) => ({
              ...example,
              id: crypto.randomUUID(),
            })),
          }))
        : [{ partOfSpeech: null, definition: "", examples: [], id: crypto.randomUUID() }]
    );
  }, [card, setMeanings]);

  const handleUpdate = async () => {
    if (!card) return;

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
    try {
      const result = await callAction("updateCard", {
        cardId: card.id,
        word: word.trim(),
        ipa: showIpa && ipa.trim() ? ipa.trim() : null,
        meanings: validMeanings.map((meaning) => ({
          partOfSpeech: card.cardType === "SENTENCE" ? null : meaning.partOfSpeech?.trim() || null,
          definition: meaning.definition.trim(),
          examples:
            card.cardType === "SENTENCE"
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
        throw new Error(result.message || t("deck_id.cardUpdated"));
      }

      onUpdated();
      onClose();
      toast.success(t("deck_id.cardUpdated"));
    } catch (error) {
      handleError(error, t("common.unknownError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!card) return null;

  const cardTypeLabel =
    card.cardType === "WORD"
      ? t("deck_id.wordCard")
      : card.cardType === "PHRASE"
        ? t("deck_id.phraseCard")
        : t("deck_id.sentenceCard");

  return (
    <Modal open={isOpen} onClose={onClose} size="md">
      <Modal.Header>
        <Modal.Title>{t("deck_id.updateCard")}</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <HStack gap={2} className="text-sm text-gray-500">
          <Badge>{t("deck_id.card")}</Badge>
          <Badge variant="info">{cardTypeLabel}</Badge>
          <Badge>{card.queryLang}</Badge>
        </HStack>

        <Field
          label={card.cardType === "SENTENCE" ? t("deck_id.sentence") : t("deck_id.word")}
          required
        >
          <Input
            value={word}
            onChange={(event) => setWord(event.target.value)}
            className="w-full"
          />
        </Field>

        {showIpa && (
          <Field label={t("deck_id.ipa")}>
            <Input
              value={ipa}
              onChange={(event) => setIpa(event.target.value)}
              className="w-full"
              placeholder={t("deck_id.ipaPlaceholder")}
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
          {t("deck_id.cancel")}
        </Button>
        <Button variant="default" onClick={() => void handleUpdate()} loading={isSubmitting}>
          {isSubmitting ? t("deck_id.updating") : t("deck_id.update")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
