/* ==========================================================================
 * Breadcrumb.tsx — 面包屑导航
 * ========================================================================== */
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

interface BreadcrumbProps {
  /** 当前页名（章节标题 / 公式页名） */
  current: string;
}

export function Breadcrumb({ current }: BreadcrumbProps) {
  const t = useTranslations("nav");
  return (
    <nav className="breadcrumb" aria-label={t("pathAria")}>
      <span>{t("rootCrumb")}</span>
      <span className="breadcrumb__sep" aria-hidden="true">
        <ChevronRight size={14} />
      </span>
      <span className="breadcrumb__current">{current}</span>
    </nav>
  );
}
