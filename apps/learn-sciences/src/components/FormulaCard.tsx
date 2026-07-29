"use client";
/* ==========================================================================
 * FormulaCard.tsx — 单条公式卡片
 * markupSymbols(latex, symbols, dict) → KaTeX display 渲染。
 * 符号点击由父级做事件委托（监听 .sym），本组件只负责渲染。
 *
 * 「非必背」徽标文案 + tooltip 走 messages.formula。
 * ========================================================================== */
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import type { Formula, SymbolDict } from "../data/types";
import { markupSymbols } from "../lib/markupSymbols";
import { renderDisplay } from "../lib/katex";
import { DerivationSteps } from "./DerivationSteps";

interface FormulaCardProps {
  formula: Formula;
  symbols: SymbolDict;
}

export function FormulaCard({ formula, symbols }: FormulaCardProps) {
  const t = useTranslations("formula");
  const mathHtml = renderDisplay(markupSymbols(formula.latex, formula.symbols, symbols));

  return (
    <Card variant="bordered" padding="md" className="formula" id={`f-${formula.id}`}>
      <h4 className="formula__title">
        <span className="formula__title-text">{formula.title}</span>
        {formula.memorize === false && (
          <Badge variant="neutral" size="sm" title={t("notMemorizedTip")}>
            {t("notMemorized")}
          </Badge>
        )}
      </h4>
      <div className="formula-math" dangerouslySetInnerHTML={{ __html: mathHtml }} />
      {formula.note && <p className="formula__note">{formula.note}</p>}
      {formula.derivation && formula.derivation.length > 0 && (
        <DerivationSteps steps={formula.derivation} symbols={symbols} />
      )}
    </Card>
  );
}
