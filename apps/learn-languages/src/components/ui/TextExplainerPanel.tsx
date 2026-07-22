"use client";

import { useEffect } from "react";
import { Loader2, GraduationCap, RefreshCw, X } from "lucide-react";
import { IconButton } from "@/design-system/icon-button";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { useExplainStream } from "@/hooks/useExplainStream";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { usePathname } from "next/navigation";
import Link from "next/link";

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
  const { markdown, loading, error, start } = useExplainStream();

  useEffect(() => {
    start({ text, queryLang, definitionLang: defLang });
  }, [text, queryLang, defLang]);

  return (
    <div className="flex max-h-full w-full flex-col overflow-hidden rounded-xl bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <GraduationCap size={16} className="text-primary-500" />
          <span className="text-sm font-bold text-gray-900">{t("title")}</span>
          {loading && <Loader2 size={12} className="animate-spin text-gray-400" />}
        </div>
        <div className="flex items-center gap-1">
          {markdown && !loading && (
            <IconButton
              onClick={() => start({ text, queryLang, definitionLang: defLang }, true)}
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
        <blockquote className="mb-4 border-l-4 border-primary-200 bg-gray-50 px-4 py-2">
          <p className="text-sm text-gray-600" dir="auto">{text}</p>
        </blockquote>

        {loading && !markdown && (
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

        {markdown && (
          <MarkdownRenderer className="prose-sm text-gray-700">{markdown}</MarkdownRenderer>
        )}
      </div>
    </div>
  );
}
