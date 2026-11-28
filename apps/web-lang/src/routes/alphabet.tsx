/**
 * /alphabet —— 字母表选择 + 卡片浏览。
 *
 * 数据从 public/alphabets/*.json 客户端 fetch；响应经 Zod 校验后才使用。
 */
import { useEffect, useState } from "react";
import { createRoute } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { AlphabetCard } from "@/pages/alphabet/alphabet-card";
import { lettersSchema, type Letter, type SupportedAlphabet } from "@/pages/alphabet/letters";
import { learnLayoutRoute } from "@/routes/_learn";

const ALPHABET_OPTIONS: { value: SupportedAlphabet; label: string; color: string }[] = [
  { value: "japanese", label: "あいうえお", color: "#a56068" },
  { value: "english", label: "ABC", color: "#578aad" },
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d" },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486" },
];

type LoadingState = "idle" | "loading" | "success" | "error";

export const alphabetRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "alphabet",
  component: AlphabetPage,
  head: () => ({
    meta: [{ title: "Alphabet | Learn Languages" }],
  }),
});

function AlphabetPage() {
  const { t } = useTranslation();
  const [chosenAlphabet, setChosenAlphabet] = useState<SupportedAlphabet | null>(null);
  const [alphabetData, setAlphabetData] = useState<Letter[] | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>("idle");

  useEffect(() => {
    if (!chosenAlphabet || alphabetData) return;

    const controller = new AbortController();

    async function loadAlphabet() {
      setLoadingState("loading");
      try {
        const response = await fetch(`/alphabets/${chosenAlphabet}.json`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Alphabet request failed: ${response.status}`);

        const parsed = lettersSchema.parse(await response.json());
        if (parsed.length === 0) throw new Error("Alphabet is empty");

        setAlphabetData(parsed);
        setLoadingState("success");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Failed to load alphabet", error);
        setLoadingState("error");
      }
    }

    void loadAlphabet();

    return () => controller.abort();
  }, [chosenAlphabet, alphabetData]);

  useEffect(() => {
    if (loadingState !== "error") return;
    const timer = setTimeout(() => {
      setLoadingState("idle");
      setChosenAlphabet(null);
      setAlphabetData(null);
    }, 2000);
    return () => clearTimeout(timer);
  }, [loadingState]);

  if (!chosenAlphabet) {
    return (
      <>
        <PageHeader
          title={t("alphabet.chooseCharacters")}
          subtitle={t("alphabet.chooseAlphabetHint")}
        />

        <div className="grid grid-cols-2 gap-4">
          {ALPHABET_OPTIONS.map((option) => (
            <Card
              key={option.value}
              variant="flat"
              padding="sm"
              clickable
              onClick={() => setChosenAlphabet(option.value)}
              className="text-center"
            >
              <span
                className="mb-2 block text-3xl font-bold sm:text-4xl"
                style={{ color: option.color }}
              >
                {option.label}
              </span>
              <span className="text-sm text-gray-600 sm:text-base">
                {t(`alphabet.${option.value}`)}
              </span>
            </Card>
          ))}
        </div>
      </>
    );
  }

  if (loadingState === "loading") {
    return <div className="text-center text-2xl text-gray-600">{t("alphabet.loading")}</div>;
  }

  if (loadingState === "error") {
    return <div className="text-center text-2xl text-red-600">{t("alphabet.loadFailed")}</div>;
  }

  if (loadingState === "success" && alphabetData) {
    return (
      <AlphabetCard
        alphabet={alphabetData}
        alphabetType={chosenAlphabet}
        onBack={() => {
          setChosenAlphabet(null);
          setAlphabetData(null);
          setLoadingState("idle");
        }}
      />
    );
  }

  return null;
}
