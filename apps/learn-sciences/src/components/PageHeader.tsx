"use client";
/* ==========================================================================
 * PageHeader.tsx — 共享页头（返回链接 + 标题 + 右侧控件槽）
 *
 * 三种全宽页（公式手册 / 背记 / 例题）复用同一套页头结构与样式。
 * sticky 模式用于公式手册全幅粘性工具条（替换原 .fields-toolbar）；
 * 默认模式用于居中单列页（背记 / 例题）。
 *
 * i18n：backLabel / backTo 缺省时走 messages.common.home + 当前 locale 前缀。
 * ========================================================================== */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@goddonebianu/design-system/button";
import { withLocale } from "../config/i18n";

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** 返回链接目标（根相对，自动加 locale 前缀），默认回首页 */
  backTo?: string;
  backLabel?: string;
  /** 全幅粘性工具条（公式手册用）；默认否（居中单列页） */
  sticky?: boolean;
  /** 右侧控件槽（筛选/选择/搜索等） */
  children?: ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  backTo = "/",
  backLabel,
  sticky = false,
  children,
}: PageHeaderProps) {
  const locale = useLocale();
  const t = useTranslations("common");
  return (
    <div className={`page-header${sticky ? "page-header--sticky" : ""}`}>
      <div className="page-header__left">
        <Button asChild variant="ghost" size="sm">
          <Link href={withLocale(locale, backTo)} title={t("back")}>
            <ArrowLeft size={14} className="mr-1" aria-hidden="true" />
            {backLabel ?? t("home")}
          </Link>
        </Button>
        <div className="page-header__title">
          <span className="page-header__name">{title}</span>
          {subtitle && <span className="page-header__sub">{subtitle}</span>}
        </div>
      </div>
      {children && <div className="page-header__right">{children}</div>}
    </div>
  );
}
