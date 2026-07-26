"use client";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CardType } from "@/modules/card/card-action-dto";
import type { MeaningWithId } from "./useMeaningsForm";

interface MeaningsEditorProps {
  meanings: MeaningWithId[];
  cardType: CardType;
  addMeaning: () => void;
  removeMeaning: (index: number) => void;
  updateMeaning: (index: number, field: "partOfSpeech" | "definition", value: string) => void;
  addExample: (meaningIndex: number) => void;
  removeExample: (meaningIndex: number, exampleIndex: number) => void;
  updateExample: (
    meaningIndex: number,
    exampleIndex: number,
    field: "example" | "translation",
    value: string,
  ) => void;
}

/**
 * Shared meanings/examples editing UI for AddCardModal and EditCardModal.
 * Renders the header row (label + "add meaning") and the meanings list.
 * Each modal wraps this in its own outer div to control surrounding layout.
 * `cardType === "SENTENCE"` hides part-of-speech and example inputs.
 */
export function MeaningsEditor({
  meanings,
  cardType,
  addMeaning,
  removeMeaning,
  updateMeaning,
  addExample,
  removeExample,
  updateExample,
}: MeaningsEditorProps) {
  const t = useTranslations("deck_id");
  const showPartOfSpeech = cardType !== "SENTENCE";

  return (
    <>
      <HStack justify="between" className="mb-2">
        <label className="block text-sm font-medium text-gray-800">{t("meanings")} *</label>
        <Button variant="link" onClick={addMeaning} className="text-sm text-blue-600 hover:text-blue-700">
          {t("addMeaning")}
        </Button>
      </HStack>

      <VStack gap={4}>
        {meanings.map((meaning, index) => (
          <div key={meaning.id} className="space-y-2 rounded-lg bg-gray-50 p-3">
            <HStack gap={2}>
              {showPartOfSpeech && (
                <div className="w-28 shrink-0">
                  <Input
                    value={meaning.partOfSpeech || ""}
                    onChange={(e) => updateMeaning(index, "partOfSpeech", e.target.value)}
                    placeholder={t("partOfSpeech")}
                    className="w-full"
                  />
                </div>
              )}
              <div className="flex-1">
                <Input
                  value={meaning.definition || ""}
                  onChange={(e) => updateMeaning(index, "definition", e.target.value)}
                  placeholder={t("definition")}
                  className="w-full"
                />
              </div>
              {meanings.length > 1 && (
                <IconButton
                  onClick={() => removeMeaning(index)}
                  className="h-auto p-2 text-gray-400 hover:text-red-500"
                >
                  <Trash2 size={16} />
                </IconButton>
              )}
            </HStack>
            {showPartOfSpeech && (
              <div className="space-y-2">
                {meaning.examples.map((ex, exIdx) => (
                  <div key={ex.id} className="space-y-1.5 rounded-md bg-white p-2">
                    <HStack gap={2} align="start">
                      <div className="flex-1">
                        <Textarea
                          value={ex.example}
                          onChange={(e) =>
                            updateExample(index, exIdx, "example", e.target.value)
                          }
                          placeholder={t("examplePlaceholder")}
                          className="min-h-[40px] w-full text-sm"
                        />
                      </div>
                      <IconButton
                        onClick={() => removeExample(index, exIdx)}
                        className="shrink-0 p-1 text-gray-400 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </HStack>
                    <Input
                      value={ex.translation || ""}
                      onChange={(e) =>
                        updateExample(index, exIdx, "translation", e.target.value)
                      }
                      placeholder={t("translationPlaceholder")}
                      className="w-full text-sm"
                      size="sm"
                    />
                  </div>
                ))}
                <Button variant="link"
                  onClick={() => addExample(index)}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  {t("addExample")}
                </Button>
              </div>
            )}
          </div>
        ))}
      </VStack>
    </>
  );
}
