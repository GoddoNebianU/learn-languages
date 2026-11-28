import { Trash2 } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { HStack, VStack } from "@goddonebianu/design-system/stack";
import { Textarea } from "@goddonebianu/design-system/textarea";

import type { CardType, MeaningWithId } from "@/features/cards/types";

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
    value: string
  ) => void;
}

/** Shared meaning/example editor rows used by both card modals. */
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
  const { t } = useTranslation();
  const showPartOfSpeech = cardType !== "SENTENCE";

  return (
    <>
      <HStack justify="between" className="mb-2">
        <label className="block text-sm font-medium text-gray-800">{t("deck_id.meanings")} *</label>
        <Button
          variant="link"
          onClick={addMeaning}
          className="text-sm text-blue-600 hover:text-blue-700"
        >
          {t("deck_id.addMeaning")}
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
                    onChange={(event) => updateMeaning(index, "partOfSpeech", event.target.value)}
                    placeholder={t("deck_id.partOfSpeech")}
                    className="w-full"
                  />
                </div>
              )}
              <div className="flex-1">
                <Input
                  value={meaning.definition || ""}
                  onChange={(event) => updateMeaning(index, "definition", event.target.value)}
                  placeholder={t("deck_id.definition")}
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
                {meaning.examples.map((example, exampleIndex) => (
                  <div key={example.id} className="space-y-1.5 rounded-md bg-white p-2">
                    <HStack gap={2} align="start">
                      <div className="flex-1">
                        <Textarea
                          value={example.example}
                          onChange={(event) =>
                            updateExample(index, exampleIndex, "example", event.target.value)
                          }
                          placeholder={t("deck_id.examplePlaceholder")}
                          className="min-h-[40px] w-full text-sm"
                        />
                      </div>
                      <IconButton
                        onClick={() => removeExample(index, exampleIndex)}
                        className="shrink-0 p-1 text-gray-400 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </HStack>
                    <Input
                      value={example.translation || ""}
                      onChange={(event) =>
                        updateExample(index, exampleIndex, "translation", event.target.value)
                      }
                      placeholder={t("deck_id.translationPlaceholder")}
                      className="w-full text-sm"
                      size="sm"
                    />
                  </div>
                ))}
                <Button
                  variant="link"
                  onClick={() => addExample(index)}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  {t("deck_id.addExample")}
                </Button>
              </div>
            )}
          </div>
        ))}
      </VStack>
    </>
  );
}
