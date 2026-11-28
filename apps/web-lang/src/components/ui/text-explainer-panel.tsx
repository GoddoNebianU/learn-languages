/**
 * Streaming sentence-explainer panel.
 */
import { GraduationCap, RefreshCw } from "lucide-react";
import { useTranslation } from "@lernu/i18n/react";
import { useLocation } from "@tanstack/react-router";

import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Spinner } from "@goddonebianu/design-system/spinner";

import { FloatingPanel } from "@/components/ui/floating-panel";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/config";

export interface TextExplainerPanelProps {
  text: string;
  markdown: string;
  loading: boolean;
  error: string | null;
  onRegenerate: () => void;
  onClose: () => void;
}

export function TextExplainerPanel({
  text,
  markdown,
  loading,
  error,
  onRegenerate,
  onClose,
}: TextExplainerPanelProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <FloatingPanel
      header={
        <>
          <GraduationCap size={16} className="text-primary-500" />
          <span className="text-sm font-bold text-foreground">{t("explainer.title")}</span>
          {loading && <Spinner size={12} aria-label={t("explainer.loading")} />}
        </>
      }
      actions={
        !loading && (markdown || error) ? (
          <IconButton
            onClick={onRegenerate}
            disabled={loading}
            aria-label={t("explainer.regenerate")}
            title={t("explainer.regenerate")}
          >
            <RefreshCw size={16} />
          </IconButton>
        ) : undefined
      }
      onClose={onClose}
    >
      <div className="shrink-0 border-b border-gray-100 bg-gray-50 px-5 py-3">
        <p className="text-sm text-gray-600" dir="auto">
          {text}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && !markdown && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Spinner size={16} aria-label={t("explainer.loading")} />
            {t("explainer.loading")}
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

        {markdown && (
          <MarkdownRenderer className="prose-sm text-gray-700">{markdown}</MarkdownRenderer>
        )}
      </div>
    </FloatingPanel>
  );
}
