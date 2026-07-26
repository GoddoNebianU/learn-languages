"use client";

import { Spinner } from "@goddonebianu/design-system/spinner";
import { Suspense, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useDictionaryStore, setDictionaryToastMessages } from "./stores/dictionaryStore";
import { useShallow } from "zustand/react/shallow";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { HStack } from "@goddonebianu/design-system/stack";
import { LanguageSelector } from "./LanguageSelector";
import { ReadingMode } from "./ReadingMode";
import { NormalMode } from "./NormalMode";
import { authClient } from "@/lib/auth/auth-client";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";
import { actionGetMyDecks } from "@/modules/deck/deck-action";
import type { ActionOutputDeck } from "@/modules/deck/deck-action-dto";

interface DictionaryClientProps {
  initialDecks: ActionOutputDeck[];
}

function DictionaryClientInner({ initialDecks }: DictionaryClientProps) {
  const t = useTranslations("dictionary");
  const tc = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();

  const isReadingMode = searchParams.get("mode") === "reading";

  const { queryLang, definitionLang, setQueryLang, setDefinitionLang } =
    useDictionaryStore(
      useShallow((s) => ({
        queryLang: s.queryLang,
        definitionLang: s.definitionLang,
        setQueryLang: s.setQueryLang,
        setDefinitionLang: s.setDefinitionLang,
      }))
    );

  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));
  const { data: session } = authClient.useSession();
  const isLoggedIn = noSignup || !!session;
  const [decks, setDecks] = useState<ActionOutputDeck[]>(initialDecks);

  useEffect(() => {
    if (noSignup || session?.user?.id) {
      actionGetMyDecks().then((result) => {
        if (result.success && result.data) {
          setDecks(result.data);
        }
      }).catch(() => {});
    }
  }, [session?.user?.id, noSignup]);

  useEffect(() => {
    setDictionaryToastMessages({
      searchFailed: tc("searchFailed"),
      reLookupSuccessful: tc("reLookupSuccessful"),
      reLookupFailed: tc("reLookupFailed"),
    });
  }, [tc]);

  const handleModeToggle = (mode: "normal" | "reading") => {
    if (mode === "reading") {
      router.push("/dictionary?mode=reading");
    } else {
      router.push("/dictionary");
    }
  };

  const modeProps = {
    queryLang,
    definitionLang,
    decks,
    isLoggedIn,
  };

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("description")} />

      {/* Mode Toggle */}
      <div className="mb-6 flex justify-center">
        <HStack align="center" gap={2}>
          <Button
            variant={isReadingMode ? "secondary" : "default"}
            onClick={() => handleModeToggle("normal")}
            size="sm"
          >
            {t("normalMode")}
          </Button>
          <Button
            variant={isReadingMode ? "default" : "secondary"}
            onClick={() => handleModeToggle("reading")}
            size="sm"
          >
            {t("readingMode")}
          </Button>
        </HStack>
      </div>

      {/* Shared Language Settings */}
      <Card variant="bordered" padding="md" className="mb-4">
        <div className="mb-3">
          <span className="font-semibold text-gray-800">{t("languageSettings")}</span>
        </div>

        <div className="space-y-4">
          <LanguageSelector
            label={t("queryLanguage")}
            hint={t("queryLanguageHint")}
            value={queryLang}
            onChange={setQueryLang}
          />

          <LanguageSelector
            label={t("definitionLanguage")}
            hint={t("definitionLanguageHint")}
            value={definitionLang}
            onChange={setDefinitionLang}
          />
        </div>
      </Card>

      {isReadingMode ? (
        <ReadingMode {...modeProps} />
      ) : (
        <NormalMode {...modeProps} />
      )}
    </>
  );
}

export function DictionaryClient({ initialDecks }: DictionaryClientProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <DictionaryClientInner initialDecks={initialDecks} />
    </Suspense>
  );
}
