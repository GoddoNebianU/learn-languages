"use client";
/* ==========================================================================
 * SymbolPopover.tsx — 符号定义弹窗
 * 点击公式中的符号 → 弹窗显示符号（行内 KaTeX）+ name/desc/unit。
 * 迁移自 legacy/js/formula-core.js 的 createPopover。
 *
 * 受控组件：父级传入 anchor（被点击的 .sym 元素）+ token + 字典；null 则关闭。
 * 「单位：」前缀走 messages.formula.unitLabel（ICU {unit}）。
 * ========================================================================== */
import { useTranslations } from "next-intl";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Popover, PopoverAnchor, PopoverContent } from "@goddonebianu/design-system/popover";
import { X } from "lucide-react";
import type { SymbolDef } from "../data/types";
import { renderInline } from "../lib/katex";

interface SymbolPopoverProps {
  def: SymbolDef | null;
  token: string | null;
  anchor: HTMLElement | null;
  onClose: () => void;
}

export function SymbolPopover({ def, token, anchor, onClose }: SymbolPopoverProps) {
  const t = useTranslations("formula");
  const tCommon = useTranslations("common");
  if (!def || !token || !anchor) return null;

  const symHtml = renderInline(token);
  // PopoverAnchor 接受 virtualRef 用于把已有 DOM 节点作为定位锚点
  const anchorRef: { current: HTMLElement | null } = { current: anchor };

  return (
    <Popover
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent align="start" sideOffset={4} className="fields-popover is-open">
        <IconButton
          icon={<X size={14} />}
          tone="muted"
          onClick={onClose}
          aria-label={tCommon("close")}
          className="fields-popover__close"
        />
        <div className="fields-popover__sym" dangerouslySetInnerHTML={{ __html: symHtml }} />
        <div className="fields-popover__name">{def.name}</div>
        <div className="fields-popover__desc">{def.desc}</div>
        <div className="fields-popover__unit">{t("unitLabel", { unit: def.unit })}</div>
      </PopoverContent>
    </Popover>
  );
}
