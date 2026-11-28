/** Save-as-card modal for the translator (deck picker + front/back preview). */
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Modal } from "@goddonebianu/design-system/modal";
import { Select } from "@goddonebianu/design-system/select";

import type { Deck } from "@/features/decks/types";

interface SaveCardModalProps {
  open: boolean;
  onClose: () => void;
  decks: Deck[];
  deckId: number | undefined;
  onDeckIdChange: (deckId: number) => void;
  sourceText: string | undefined;
  translatedText: string | undefined;
  onSave: () => void;
  isSaving: boolean;
}

export function SaveCardModal({
  open,
  onClose,
  decks,
  deckId,
  onDeckIdChange,
  sourceText,
  translatedText,
  onSave,
  isSaving,
}: SaveCardModalProps) {
  const { t } = useTranslation();

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="p-6">
        <h2 className="mb-4 text-xl font-semibold">{t("translator.saveAsCard")}</h2>
        <div className="mb-4">
          <label className="mb-1 block text-sm font-medium text-gray-700">
            {t("translator.selectDeck")}
          </label>
          <Select
            className="w-full"
            value={deckId ?? ""}
            onChange={(event) => onDeckIdChange(Number(event.target.value))}
          >
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="mb-4 rounded bg-gray-50 p-3 text-sm">
          <div className="mb-1 font-medium">{t("translator.front")}:</div>
          <div className="mb-2 text-gray-700">{sourceText}</div>
          <div className="mb-1 font-medium">{t("translator.back")}:</div>
          <div className="text-gray-700">{translatedText}</div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t("translator.cancel")}
          </Button>
          <Button variant="default" onClick={onSave} loading={isSaving}>
            {t("translator.save")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
