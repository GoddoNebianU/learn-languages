"use client";
/** MemorizeCard —— 单张闪卡渲染（题面 / 揭晓按钮 / 答案 + 关联符号弹窗触发）。 */
import { ArrowLeft, ArrowRight, Check, Circle } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { renderDisplay } from "../../lib/katex";
import { getRegistry, markupSymbols } from "../../lib/markupSymbols";
import type { FormulaCategory, SymbolDef, SymbolDict } from "../../data/types";

export interface MemorizeCardProps {
  current: {
    id: string;
    title: string;
    latex: string;
    symbols: string[];
    cat: string;
    note?: string;
  };
  pos: number;
  total: number;
  revealed: boolean;
  currentKnown: boolean;
  categories: FormulaCategory[];
  symbols: SymbolDict;
  onReveal: () => void;
  onGo: (dir: 1 | -1) => void;
  onMainAction: () => void;
  onToggleKnown: () => void;
  onPopoverChange: (state: { token: string; def: SymbolDef; anchor: HTMLElement } | null) => void;
}

export function MemorizeCard({
  current,
  pos,
  total,
  revealed,
  currentKnown,
  categories,
  symbols,
  onReveal,
  onGo,
  onMainAction,
  onToggleKnown,
  onPopoverChange,
}: MemorizeCardProps) {
  const registry = getRegistry(symbols);
  const answerHtml = renderDisplay(markupSymbols(current.latex, current.symbols, symbols));

  const onAnswerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!registry) return;
    const sym = (e.target as HTMLElement).closest(".sym") as HTMLElement | null;
    if (!sym) return;
    e.preventDefault();
    e.stopPropagation();
    const m = (sym.getAttribute("class") || "").match(/sym-([A-Za-z0-9_-]+)/);
    if (!m) return;
    const token = registry.resolve(m[1]);
    if (!token) return;
    const def = symbols[token];
    if (def) onPopoverChange({ token, def, anchor: sym });
  };

  return (
    <article
      className="memorize-card"
      data-revealed={revealed}
      onClick={() => (!revealed ? onReveal() : undefined)}
      title={revealed ? "按 → 看下一张" : "点击或按空格揭晓答案"}
    >
      <header className="memorize-card__head">
        <span className="memorize-card__index">
          第 {pos + 1} / {total}
        </span>
        <span className="memorize-card__cat">
          {categories.find((c) => c.id === current.cat)?.name}
        </span>
        <Button
          variant={currentKnown ? "default" : "ghost"}
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onToggleKnown();
          }}
          title="标记此公式为已掌握（m）"
          aria-pressed={currentKnown}
        >
          {currentKnown ? (
            <>
              <Check size={14} aria-hidden="true" /> 会了
            </>
          ) : (
            <>
              <Circle size={14} aria-hidden="true" /> 会了
            </>
          )}
        </Button>
      </header>

      <div className="memorize-card__title">{current.title}</div>

      <div className="memorize-card__body">
        <div className="memorize-card__body-inner">
          {!revealed ? (
            <div className="memorize-card__hint">
              <span className="memorize-card__hint-line">回想这条公式</span>
              <span className="memorize-card__hint-key">
                点击卡片 / 按 <kbd>Space</kbd> 揭晓
              </span>
            </div>
          ) : (
            <div
              className="memorize-card__answer"
              onClick={onAnswerClick}
              dangerouslySetInnerHTML={{ __html: answerHtml }}
            />
          )}

          {revealed && current.note && <p className="memorize-card__note">{current.note}</p>}
        </div>
      </div>

      <footer className="memorize-card__foot">
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onGo(-1);
          }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          上一张 <kbd className="memorize-kbd">←</kbd>
        </Button>

        <Button
          variant="default"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onMainAction();
          }}
        >
          {revealed ? (
            <>
              下一张
              <ArrowRight size={14} aria-hidden="true" />
            </>
          ) : (
            "揭晓答案"
          )}
          <kbd className="memorize-kbd">Space</kbd>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onGo(1);
          }}
        >
          下一张 <kbd className="memorize-kbd">→</kbd>
        </Button>
      </footer>
    </article>
  );
}
