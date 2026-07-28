"use client";
/* ==========================================================================
 * FormulaCard.tsx — 单条公式卡片
 * markupSymbols(latex, symbols, dict) → KaTeX display 渲染。
 * 符号点击由父级做事件委托（监听 .sym），本组件只负责渲染。
 * 右上角星标按钮：收藏 toggle（viewId + formulaId）。
 * ========================================================================== */
import { Star } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import type { Formula, SymbolDict } from "../data/types";
import { markupSymbols } from "../lib/markupSymbols";
import { renderDisplay } from "../lib/katex";
import { DerivationSteps } from "./DerivationSteps";
import { useFavoriteStore, formulaFavKey } from "../store/useFavoriteStore";

interface FormulaCardProps {
  formula: Formula;
  symbols: SymbolDict;
  /** 公式视图 id（收藏键之一）；不传则不渲染星标 */
  viewId: string;
}

export function FormulaCard({ formula, symbols, viewId }: FormulaCardProps) {
  const mathHtml = renderDisplay(markupSymbols(formula.latex, formula.symbols, symbols));

  const key = formulaFavKey(viewId, formula.id);
  const isFavorite = useFavoriteStore((s) => Boolean(s.items[key]));
  const toggleFavorite = useFavoriteStore((s) => s.toggleFavorite);

  return (
    <Card variant="bordered" padding="md" className="formula" id={`f-${formula.id}`}>
      <IconButton
        icon={
          <Star
            size={16}
            strokeWidth={1.6}
            fill={isFavorite ? "currentColor" : "none"}
            aria-hidden="true"
          />
        }
        tone="muted"
        className="formula__fav"
        data-fav={isFavorite}
        aria-label={isFavorite ? "取消收藏" : "收藏公式"}
        aria-pressed={isFavorite}
        title={isFavorite ? "取消收藏" : "收藏公式"}
        onClick={(e) => {
          e.stopPropagation();
          toggleFavorite(key);
        }}
      />
      <h4 className="formula__title">
        <span className="formula__title-text">{formula.title}</span>
        {formula.memorize === false && (
          <Badge
            variant="neutral"
            size="sm"
            title="非必背：试卷公式表常给出，或可由已背公式现场推出"
          >
            非必背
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
