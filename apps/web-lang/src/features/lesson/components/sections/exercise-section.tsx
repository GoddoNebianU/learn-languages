import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";

import { Alert } from "@goddonebianu/design-system/alert";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Text } from "@goddonebianu/design-system/text";
import { VStack, HStack } from "@goddonebianu/design-system/stack";

import type { ExerciseQuestion } from "@/features/lesson/types";

export function ExerciseSection({ questions }: { questions: ExerciseQuestion[] }) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<number, string | number>>({});
  const [submitted, setSubmitted] = useState<Record<number, boolean>>({});
  if (questions.length === 0) return null;

  return (
    <VStack gap={4} align="stretch">
      {questions.map((question, index) => {
        const wasSubmitted = submitted[index] ?? false;
        const correct =
          wasSubmitted &&
          (question.type === "MULTIPLE_CHOICE"
            ? Number(answers[index]) === Number(question.answer)
            : String(answers[index] ?? "")
                .trim()
                .toLowerCase() === String(question.answer).trim().toLowerCase());

        return (
          <Card key={index} variant="bordered" padding="md">
            <VStack gap={3} align="stretch">
              <HStack gap={2} align="center">
                <Badge variant="neutral">
                  {question.type === "MULTIPLE_CHOICE"
                    ? t("courses.lesson.choice")
                    : t("courses.lesson.fill")}
                </Badge>
                <Text weight="semibold" className="whitespace-pre-line">
                  {index + 1}. {question.question}
                </Text>
              </HStack>

              {question.type === "MULTIPLE_CHOICE" && question.options && (
                <VStack gap={1} align="stretch">
                  {question.options.map((option, optionIndex) => {
                    const selected = answers[index] === optionIndex;
                    const showResult = wasSubmitted && selected;
                    const showCorrect = wasSubmitted && optionIndex === Number(question.answer);
                    return (
                      <button
                        key={optionIndex}
                        type="button"
                        disabled={wasSubmitted}
                        onClick={() =>
                          setAnswers((previous) => ({ ...previous, [index]: optionIndex }))
                        }
                        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-base transition-colors ${
                          showResult
                            ? correct
                              ? "border-success-300 bg-success-50"
                              : "border-error-300 bg-error-50"
                            : showCorrect
                              ? "border-success-300 bg-success-50"
                              : selected
                                ? "border-primary-400 bg-primary-50"
                                : "border-gray-200 hover:bg-gray-50"
                        } ${wasSubmitted ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <span className="font-mono text-xs text-gray-500">
                          {String.fromCharCode(65 + optionIndex)}
                        </span>
                        <Text>{option}</Text>
                      </button>
                    );
                  })}
                </VStack>
              )}

              {question.type === "FILL_BLANK" && (
                <Input
                  variant="bordered"
                  disabled={wasSubmitted}
                  value={typeof answers[index] === "string" ? String(answers[index]) : ""}
                  onChange={(event) =>
                    setAnswers((previous) => ({ ...previous, [index]: event.target.value }))
                  }
                  placeholder={t("courses.lesson.typeAnswer")}
                />
              )}

              <HStack gap={2} align="center">
                {!wasSubmitted ? (
                  <Button
                    variant="default"
                    size="sm"
                    disabled={answers[index] === undefined || answers[index] === ""}
                    onClick={() => setSubmitted((previous) => ({ ...previous, [index]: true }))}
                  >
                    {t("courses.lesson.check")}
                  </Button>
                ) : (
                  <HStack gap={2} align="center">
                    {correct ? (
                      <HStack gap={1} align="center" className="text-success-600">
                        <CheckCircle2 size={16} />
                        <Text size="sm" weight="medium">
                          {t("courses.lesson.correct")}
                        </Text>
                      </HStack>
                    ) : (
                      <HStack gap={1} align="center" className="text-error-600">
                        <XCircle size={16} />
                        <Text size="sm" weight="medium">
                          {t("courses.lesson.answerLabel", {
                            answer: String(question.answer),
                          })}
                        </Text>
                      </HStack>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSubmitted((previous) => ({ ...previous, [index]: false }));
                        setAnswers((previous) => {
                          const next = { ...previous };
                          delete next[index];
                          return next;
                        });
                      }}
                    >
                      {t("courses.lesson.retry")}
                    </Button>
                  </HStack>
                )}
              </HStack>

              {wasSubmitted && question.explanation && (
                <Alert variant="info" className="text-sm">
                  {question.explanation}
                </Alert>
              )}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}
