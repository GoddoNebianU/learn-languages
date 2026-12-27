/**
 * Dictionary page orchestrator.
 *
 * Owns the shared language settings, mode switch and the user's deck list;
 * `NormalMode` / `ReadingMode` hold the mode-specific behaviour.
 */
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { useShallow } from "zustand/react/shallow";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { HStack } from "@/ui/stack";

import { PageHeader } from "@/ui/page-header";
import {
  setDictionaryToastMessages,
  useDictionaryStore,
} from "@/features/dictionary/stores/dictionary-store";
import type { DictionarySearchParams } from "@/features/dictionary/types";
import { useSession } from "@/lib/queries";
import { useMyDecks } from "@/hooks/use-my-decks";

import { DictionaryLanguageSelector } from "./dictionary-language-selector";
import { NormalMode } from "./normal-mode";
import { ReadingMode } from "./reading-mode";

interface DictionaryClientProps {
  searchParams: DictionarySearchParams;
}

type DictionaryMode = "normal" | "reading";

export function DictionaryClient({ searchParams }: DictionaryClientProps) {
  const navigate = useNavigate();
  const session = useSession();

  const isReadingMode = searchParams.mode === "reading";
  const isLoggedIn = session.user !== null;
  const decks = useMyDecks(isLoggedIn);

  const { queryLang, definitionLang, setQueryLang, setDefinitionLang } = useDictionaryStore(
    useShallow((state) => ({
      queryLang: state.queryLang,
      definitionLang: state.definitionLang,
      setQueryLang: state.setQueryLang,
      setDefinitionLang: state.setDefinitionLang,
    }))
  );

  useEffect(() => {
    setDictionaryToastMessages({
      searchFailed: t("common.searchFailed"),
      reLookupSuccessful: t("common.reLookupSuccessful"),
      reLookupFailed: t("common.reLookupFailed"),
    });
  }, [t]);

  const handleModeToggle = (mode: DictionaryMode) => {
    void navigate({
      to: "/dictionary",
      search: mode === "reading" ? { mode: "reading" } : {},
    });
  };

  const modeProps = { queryLang, definitionLang, decks, isLoggedIn };

  return (
    <>
      <PageHeader title={t("dictionary.title")} subtitle={t("dictionary.description")} />

      <div className="mb-6 flex justify-center">
        <HStack align="center" gap={2}>
          <Button
            variant={isReadingMode ? "secondary" : "default"}
            onClick={() => handleModeToggle("normal")}
            size="sm"
          >
            {t("dictionary.normalMode")}
          </Button>
          <Button
            variant={isReadingMode ? "default" : "secondary"}
            onClick={() => handleModeToggle("reading")}
            size="sm"
          >
            {t("dictionary.readingMode")}
          </Button>
        </HStack>
      </div>

      <Card variant="bordered" padding="md" className="mb-4">
        <div className="mb-3">
          <span className="font-semibold text-gray-800">{t("dictionary.languageSettings")}</span>
        </div>

        <div className="space-y-4">
          <DictionaryLanguageSelector
            label={t("dictionary.queryLanguage")}
            hint={t("dictionary.queryLanguageHint")}
            value={queryLang}
            onChange={setQueryLang}
          />

          <DictionaryLanguageSelector
            label={t("dictionary.definitionLanguage")}
            hint={t("dictionary.definitionLanguageHint")}
            value={definitionLang}
            onChange={setDefinitionLang}
          />
        </div>
      </Card>

      {isReadingMode ? (
        <ReadingMode {...modeProps} />
      ) : (
        <NormalMode {...modeProps} searchParams={searchParams} />
      )}
    </>
  );
}
