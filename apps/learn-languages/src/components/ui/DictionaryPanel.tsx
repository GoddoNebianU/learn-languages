"use client";

import { useEffect, useState } from "react";
import { Loader2, BookOpen, ExternalLink, RefreshCw, X } from "lucide-react";
import { IconButton } from "@/design-system/icon-button";
import { actionLookUpDictionary } from "@/modules/dictionary/dictionary-action";
import { InflectionNote } from "@/components/ui/InflectionNote";
import { buildDictionaryUrl } from "@/utils/dictionary";
import { formatIpaDisplay } from "@/utils/string";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { InflectionNoteData } from "@/shared/types/dictionary-type";

/**
 * Inner content of the dictionary lookup popup — the header (word + actions)
 * and body (loading / error / result entries).
 *
 * Extracted from `DictionaryModal` so that the lesson page can render it
 * side-by-side with `TextExplainerPanel` inside a single shared overlay
 * (`LessonExplorerOverlay`). `DictionaryModal` now wraps this panel in its
 * own fixed overlay for all other consumers (library, memorize, ...).
 *
 * Self-contained: owns its loading/error/result state and calls the lookup
 * action on mount and on re-lookup. No overlay or positioning logic here.
 */
export interface DictionaryPanelProps {
  word: string;
  queryLang: string;
  defLang: string;
  context?: string;
  onClose: () => void;
}

type DictResult = {
  standardForm: string;
  entries: Array<{
    ipa?: string;
    definition: string;
    partOfSpeech?: string;
    example: string;
    exampleTranslation?: string;
  }>;
  inflectionNote?: InflectionNoteData;
};

export function DictionaryPanel({ word, queryLang, defLang, context, onClose }: DictionaryPanelProps) {
  const t = useTranslations("dictionary");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DictResult | null>(null);

  const doLookup = (forceRefresh: boolean) => {
    setLoading(true);
    setError(null);
    actionLookUpDictionary({ text: word, queryLang, definitionLang: defLang, context, forceRefresh })
      .then((res) => {
        if (res.success && res.data) {
          setResult(res.data);
        } else {
          setError(res.message || t("lookupFailed"));
        }
      })
      .catch(() => setError(t("unexpectedError")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    doLookup(false);
  }, [word, queryLang, defLang]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl">
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <BookOpen size={16} className="text-primary-500" />
          <span className="text-lg font-bold text-gray-900">{word}</span>
        </div>
        <div className="flex items-center gap-1">
          {result && !loading && (
            <IconButton
              onClick={() => doLookup(true)}
              disabled={loading}
              aria-label={t("relookup")}
              title={t("relookup")}
            >
              <RefreshCw size={16} />
            </IconButton>
          )}
          <a
            href={buildDictionaryUrl(word, queryLang, defLang)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary-600"
            aria-label={t("openInDictionary")}
            title={t("openInDictionary")}
          >
            <ExternalLink size={16} />
          </a>
          <IconButton onClick={onClose} aria-label="Close">
            <X size={18} />
          </IconButton>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && (
          <div className="flex items-center gap-2 py-4 text-sm text-gray-500">
            <Loader2 size={16} className="animate-spin" />
            {t("lookingUp")}
          </div>
        )}

        {error && !loading && (
          <div className="py-4 text-center text-sm text-gray-500">
            {isUnauthorizedMessage(error) ? (
              <Link
                href={`/login?redirect=${encodeURIComponent(pathname)}`}
                className="text-primary-500 underline hover:text-primary-600"
              >
                {tc("pleaseLogin")}
              </Link>
            ) : (
              <p>{error}</p>
            )}
          </div>
        )}

        {result && !loading && (
          <div className="space-y-3">
            {result.standardForm !== word && (
              <p className="text-sm text-gray-500">{t("standardForm")} <span className="font-medium text-gray-700">{result.standardForm}</span></p>
            )}
            {result.inflectionNote && (
              <p className="text-sm text-amber-600 bg-amber-50 rounded-md px-3 py-1.5 inline-block">
                <InflectionNote note={result.inflectionNote} />
              </p>
            )}
            {result.entries.map((entry, i) => (
              <div key={i} className="rounded-lg bg-gray-50 p-3">
                {entry.ipa && (
                  <p className="mb-1 font-mono text-sm text-gray-500">{formatIpaDisplay(entry.ipa)}</p>
                )}
                {entry.partOfSpeech && (
                  <span className="mb-1 inline-block rounded bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700">
                    {entry.partOfSpeech}
                  </span>
                )}
                <p className="text-sm font-medium text-gray-900">{entry.definition}</p>
                {entry.example && (
                  <div className="mt-1">
                    <p className="text-sm italic text-gray-500">&ldquo;{entry.example}&rdquo;</p>
                    {entry.exampleTranslation && (
                      <p className="text-sm text-gray-400">&ldquo;{entry.exampleTranslation}&rdquo;</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
