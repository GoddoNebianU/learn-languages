/**
 * /alphabet —— 字母表选择 + 卡片浏览。
 *
 * 数据从 public/alphabets/*.json 客户端 fetch；响应经 Zod 校验后才使用。
 */
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { t } from "@/lib/i18n";

import { Card } from "@/ui/card";

import { PageHeader } from "@/ui/page-header";
import { lettersSchema, type SupportedAlphabet } from "@/pages/alphabet/letters";
import { learnLayoutRoute } from "@/routes/_learn";

const AlphabetCard = lazyRouteComponent(
  () => import("@/pages/alphabet/alphabet-card"),
  "AlphabetCard"
);

const ALPHABET_OPTIONS: { value: SupportedAlphabet; label: string; color: string }[] = [
  { value: "japanese", label: "あいうえお", color: "#a56068" },
  { value: "english", label: "ABC", color: "#578aad" },
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d" },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486" },
];

export const alphabetRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "alphabet",
  component: AlphabetPage,
  head: () => ({
    meta: [{ title: "Alphabet | Learn Languages" }],
  }),
});

function AlphabetPage() {
  const [chosenAlphabet, setChosenAlphabet] = useState<SupportedAlphabet | null>(null);
  const { data, isError } = useQuery({
    queryKey: ["alphabet", chosenAlphabet],
    enabled: Boolean(chosenAlphabet),
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/alphabets/${chosenAlphabet}.json`, { signal });
      if (!response.ok) throw new Error(response.statusText);
      return lettersSchema.min(1).parse(await response.json());
    },
  });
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

  if (isError)
    return (
      <button onClick={() => setChosenAlphabet(null)}>
        {t("alphabet.loadFailed")} · {t("common.back")}
      </button>
    );
  if (!data)
    return <div className="text-center text-2xl text-gray-600">{t("alphabet.loading")}</div>;
  return (
    <AlphabetCard
      alphabet={data}
      alphabetType={chosenAlphabet}
      onBack={() => setChosenAlphabet(null)}
    />
  );
}
