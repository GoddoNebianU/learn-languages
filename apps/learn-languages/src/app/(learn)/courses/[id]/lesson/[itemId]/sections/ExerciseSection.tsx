"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Alert } from "@goddonebianu/design-system/alert";
import { Text } from "@goddonebianu/design-system/text";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import type { ExerciseQuestion } from "@/modules/course/course-content-schemas";

export function ExerciseSection({ questions }: { questions: ExerciseQuestion[] }) {
  const t = useTranslations("courses.lesson");
  const [answers, setAnswers] = useState<Record<number, string | number>>({});
  const [submitted, setSubmitted] = useState<Record<number, boolean>>({});
  if (questions.length === 0) return null;

  return (
    <VStack gap={4} align="stretch">
      {questions.map((q, idx) => {
        const wasSubmitted = submitted[idx] ?? false;
        const correct =
          wasSubmitted &&
          (q.type === "MULTIPLE_CHOICE"
            ? Number(answers[idx]) === Number(q.answer)
            : String(answers[idx] ?? "")
                .trim()
                .toLowerCase() === String(q.answer).trim().toLowerCase());
        return (
          <Card key={idx} variant="bordered" padding="md">
            <VStack gap={3} align="stretch">
              <HStack gap={2} align="center">
                <Badge variant="neutral">
                  {q.type === "MULTIPLE_CHOICE" ? t("choice") : t("fill")}
                </Badge>
                <Text weight="semibold" className="whitespace-pre-line">
                  {idx + 1}. {q.question}
                </Text>
              </HStack>
              {q.type === "MULTIPLE_CHOICE" && q.options && (
                <VStack gap={1} align="stretch">
                  {q.options.map((opt, oi) => {
                    const selected = answers[idx] === oi;
                    const showResult = wasSubmitted && selected;
                    const showCorrect = wasSubmitted && oi === Number(q.answer);
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={wasSubmitted}
                        onClick={() => setAnswers((p) => ({ ...p, [idx]: oi }))}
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
                          {String.fromCharCode(65 + oi)}
                        </span>
                        <Text>{opt}</Text>
                      </button>
                    );
                  })}
                </VStack>
              )}
              {q.type === "FILL_BLANK" && (
                <Input
                  variant="bordered"
                  disabled={wasSubmitted}
                  value={typeof answers[idx] === "string" ? (answers[idx] as string) : ""}
                  onChange={(e) => setAnswers((p) => ({ ...p, [idx]: e.target.value }))}
                  placeholder={t("typeAnswer")}
                />
              )}
              <HStack gap={2} align="center">
                {!wasSubmitted ? (
                  <Button
                    variant="default"
                    size="sm"
                    disabled={answers[idx] === undefined || answers[idx] === ""}
                    onClick={() => setSubmitted((p) => ({ ...p, [idx]: true }))}
                  >
                    {t("check")}
                  </Button>
                ) : (
                  <HStack gap={2} align="center">
                    {correct ? (
                      <HStack gap={1} align="center" className="text-success-600">
                        <CheckCircle2 size={16} />
                        <Text size="sm" weight="medium">
                          {t("correct")}
                        </Text>
                      </HStack>
                    ) : (
                      <HStack gap={1} align="center" className="text-error-600">
                        <XCircle size={16} />
                        <Text size="sm" weight="medium">
                          {t("answerLabel", { answer: String(q.answer) })}
                        </Text>
                      </HStack>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSubmitted((p) => ({ ...p, [idx]: false }));
                        setAnswers((p) => {
                          const n = { ...p };
                          delete n[idx];
                          return n;
                        });
                      }}
                    >
                      {t("retry")}
                    </Button>
                  </HStack>
                )}
              </HStack>
              {wasSubmitted && q.explanation && (
                <Alert variant="info" className="text-sm">
                  {q.explanation}
                </Alert>
              )}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}
