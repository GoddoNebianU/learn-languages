/**
 * Floating dictionary lookup panel.
 *
 * Looks a word up on mount / when the target changes, renders entries,
 * inflection notes and a re-search / open-in-dictionary action pair.
 * Unauthorized lookups link to the host login page.
 */
import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, RefreshCw } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { useLocation } from "@tanstack/react-router";

import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Spinner } from "@goddonebianu/design-system/spinner";

import { FloatingPanel } from "@/components/ui/floating-panel";
import { InflectionNote } from "@/components/ui/inflection-note";
import { callAction } from "@/lib/api";
import { buildDictionaryUrl } from "@/lib/card-payload";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/config";
import { formatIpaDisplay } from "@/lib/ipa";
import type { DictionaryItem } from "@/lib/lang-types";

export interface DictionaryPanelProps {
  word: string;
  queryLang: string;
  defLang: string;
  context?: string;
  onClose: () => void;
}

export function DictionaryPanel({
  word,
  queryLang,
  defLang,
  context,
  onClose,
}: DictionaryPanelProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DictionaryItem | null>(null);

  const doLookup = (forceRefresh: boolean) => {
    setLoading(true);
    setError(null);
    callAction<DictionaryItem>("lookUpDictionary", {
      text: word,
      queryLang,
      definitionLang: defLang,
      context,
      forceRefresh,
    })
      .then((response) => {
        if (response.success && response.data) {
          setResult(response.data);
        } else {
          setError(response.message || t("dictionary.lookupFailed"));
        }
      })
      .catch(() => setError(t("dictionary.unexpectedError")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    doLookup(false);
  }, [word, queryLang, defLang]);

  return (
    <FloatingPanel
      header={
        <>
          <BookOpen size={16} className="text-primary-500" />
          <span className="text-lg font-bold text-foreground">{word}</span>
        </>
      }
      actions={
        result && !loading ? (
          <>
            <IconButton
              onClick={() => doLookup(true)}
              disabled={loading}
              aria-label={t("dictionary.relookup")}
              title={t("dictionary.relookup")}
            >
              <RefreshCw size={16} />
            </IconButton>
            <a
              href={buildDictionaryUrl(word, queryLang, defLang)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary-600"
              aria-label={t("dictionary.openInDictionary")}
              title={t("dictionary.openInDictionary")}
            >
              <ExternalLink size={16} />
            </a>
          </>
        ) : undefined
      }
      onClose={onClose}
    >
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Spinner size={16} aria-label={t("dictionary.lookingUp")} />
            {t("dictionary.lookingUp")}
          </div>
        )}

        {error && !loading && (
          <div className="py-4 text-center text-sm text-muted-foreground">
            {isUnauthorizedMessage(error) ? (
              <a
                href={loginRedirectUrl(pathname)}
                className="text-primary-500 underline hover:text-primary-600"
              >
                {t("common.pleaseLogin")}
              </a>
            ) : (
              <p>{error}</p>
            )}
          </div>
        )}

        {result && !loading && (
          <div className="space-y-3">
            {result.standardForm !== word && (
              <p className="text-sm text-muted-foreground">
                {t("dictionary.standardForm")}{" "}
                <span className="font-medium text-gray-700">{result.standardForm}</span>
              </p>
            )}
            {result.inflectionNote && (
              <p className="inline-block rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-600">
                <InflectionNote note={result.inflectionNote} />
              </p>
            )}
            {result.entries.map((entry, index) => (
              <div key={index} className="rounded-lg bg-gray-50 p-3">
                {entry.ipa && (
                  <p className="mb-1 font-mono text-sm text-muted-foreground">
                    {formatIpaDisplay(entry.ipa)}
                  </p>
                )}
                {entry.partOfSpeech && (
                  <span className="mb-1 inline-block rounded bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700">
                    {entry.partOfSpeech}
                  </span>
                )}
                <p className="text-sm font-medium text-foreground">{entry.definition}</p>
                {entry.example && (
                  <div className="mt-1">
                    <p className="text-sm text-muted-foreground italic">
                      &ldquo;{entry.example}&rdquo;
                    </p>
                    {entry.exampleTranslation && (
                      <p className="text-sm text-gray-400">
                        &ldquo;{entry.exampleTranslation}&rdquo;
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </FloatingPanel>
  );
}
