"use client";

import { GraduationCap, RefreshCw } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Spinner } from "@goddonebianu/design-system/spinner";
import { FloatingPanel } from "@/components/ui/FloatingPanel";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { usePathname } from "next/navigation";
import Link from "next/link";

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
  const t = useTranslations("explainer");
  const tc = useTranslations("common");
  const pathname = usePathname();

  return (
    <FloatingPanel
      header={
        <>
          <GraduationCap size={16} className="text-primary-500" />
          <span className="text-sm font-bold text-foreground">{t("title")}</span>
          {loading && <Spinner size={12} aria-label={t("loading")} />}
        </>
      }
      actions={
        !loading && (markdown || error) ? (
          <IconButton
            onClick={onRegenerate}
            disabled={loading}
            aria-label={t("regenerate")}
            title={t("regenerate")}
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
            <Spinner size={16} aria-label={t("loading")} />
            {t("loading")}
          </div>
        )}

        {error && !loading && (
          <div className="py-4 text-center text-sm text-muted-foreground">
            {isUnauthorizedMessage(error) ? (
              <Link
                href={loginRedirectUrl(pathname)}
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
    </FloatingPanel>
  );
}
