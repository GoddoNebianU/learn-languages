"use client";

import { useEffect, useState } from "react";
import { Loader2, GraduationCap, RefreshCw, X } from "lucide-react";
import { IconButton } from "@/design-system/icon-button";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { actionExplainText } from "@/modules/explain/explain-action";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { usePathname } from "next/navigation";
import Link from "next/link";

type ExplainResult = {
  translation: string;
  patterns: string;
  words: string;
  notes: string;
};

/**
 * Inner content of the text-explanation popup — the header (title + actions)
 * and body (loading / error / result sections).
 *
 * Paired with `DictionaryPanel` inside `LessonExplorerOverlay`: when a learner
 * clicks a word in a dialogue line or article paragraph, this panel explains
 * the whole sentence/paragraph (translation, sentence patterns, per-word
 * morphology, supplementary notes) while `DictionaryPanel` explains the word.
 *
 * Self-contained: owns its loading/error/result state and calls the explain
 * action on mount and on re-generate.
 */
export interface TextExplainerPanelProps {
  text: string;
  queryLang: string;
  defLang: string;
  onClose: () => void;
}

export function TextExplainerPanel({ text, queryLang, defLang, onClose }: TextExplainerPanelProps) {
  const t = useTranslations("explainer");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExplainResult | null>(null);

  const doExplain = (forceRefresh: boolean) => {
    setLoading(true);
    setError(null);
    actionExplainText({ text, queryLang, definitionLang: defLang, forceRefresh })
      .then((res) => {
        if (res.success && res.data) {
          setResult(res.data);
        } else {
          setError(res.message || t("failed"));
        }
      })
      .catch(() => setError(t("failed")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    doExplain(false);
  }, [text, queryLang, defLang]);

  return (
    <div className="flex max-h-full w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <GraduationCap size={16} className="text-primary-500" />
          <span className="text-sm font-bold text-gray-900">{t("title")}</span>
        </div>
        <div className="flex items-center gap-1">
          {result && !loading && (
            <IconButton
              onClick={() => doExplain(true)}
              disabled={loading}
              aria-label={t("regenerate")}
              title={t("regenerate")}
            >
              <RefreshCw size={16} />
            </IconButton>
          )}
          <IconButton onClick={onClose} aria-label="Close">
            <X size={18} />
          </IconButton>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && (
          <div className="flex items-center gap-2 py-4 text-sm text-gray-500">
            <Loader2 size={16} className="animate-spin" />
            {t("loading")}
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
          <div className="space-y-4">
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{t("translation")}</h3>
              <MarkdownRenderer className="prose-sm text-gray-700">{result.translation}</MarkdownRenderer>
            </section>
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{t("patterns")}</h3>
              <MarkdownRenderer className="prose-sm text-gray-700">{result.patterns}</MarkdownRenderer>
            </section>
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{t("words")}</h3>
              <MarkdownRenderer className="prose-sm text-gray-700">{result.words}</MarkdownRenderer>
            </section>
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{t("notes")}</h3>
              <MarkdownRenderer className="prose-sm text-gray-700">{result.notes}</MarkdownRenderer>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
