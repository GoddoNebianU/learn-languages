"use client";
/* ==========================================================================
 * ExamplesClient.tsx — 电磁场例题（期末考点全覆盖）的 client 部分
 *
 * 数据来自 content/fields/examples.json（Example[]），按分类分组展示。
 * 每题：题干（行内数学）+ 可折叠分步解答 + 最终答案 + 关联公式跳转。
 * 题干默认显示，解答默认折叠（先自己想，再展开核对）。
 *
 * 数据（FIELDS_CATEGORIES/EXAMPLES/FORMULAS）由 server 端 page.tsx 通过 props 传入。
 * ========================================================================== */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import type { Example, Formula, FormulaCategory } from "../data/types";
import { renderDisplay } from "../lib/katex";
import { renderRichText } from "../lib/text";
import { PageHeader } from "../components/PageHeader";
import { useProgressStore } from "../store/useProgressStore";

interface ExamplesClientProps {
  categories: FormulaCategory[];
  examples: Example[];
  formulas: Formula[];
}

/** 公式 id → 所属分类 id（用于关联公式的跳转目标） */
function buildFormulaMap(formulas: Formula[]): Record<string, Formula> {
  return Object.fromEntries(formulas.map((f) => [f.id, f]));
}

export function ExamplesClient({ categories, examples, formulas }: ExamplesClientProps) {
  const [catFilter, setCatFilter] = useState<string>("");
  const doneCount = useProgressStore((s) => s.countExamplesDone());
  const formulaMap = useMemo(() => buildFormulaMap(formulas), [formulas]);

  useEffect(() => {
    document.documentElement.setAttribute("data-subject", "fields");
    document.title = "电磁场例题 · 电子技术基础考纲";
  }, []);

  const total = examples.length;

  const groups = useMemo(() => {
    const items = catFilter === "" ? examples : examples.filter((e) => e.cat === catFilter);
    return categories
      .map((c) => ({
        cat: c,
        items: items.filter((e) => e.cat === c.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [catFilter, categories, examples]);

  return (
    <div className="examples-root">
      <PageHeader title="电磁场例题" subtitle={`已完成 ${doneCount}/${total} · 8 分类`} />

      {/* 分类筛选 */}
      <div className="examples-filter">
        <Button
          variant="ghost"
          size="sm"
          className="examples-chip"
          data-active={catFilter === ""}
          onClick={() => setCatFilter("")}
        >
          全部
        </Button>
        {categories.map((c) => (
          <Button
            key={c.id}
            variant="ghost"
            size="sm"
            className="examples-chip"
            data-active={catFilter === c.id}
            onClick={() => setCatFilter(c.id)}
          >
            {c.name}
          </Button>
        ))}
      </div>

      {/* 题目分组 */}
      {groups.length === 0 ? (
        <div className="examples-empty">暂无例题。</div>
      ) : (
        groups.map((g) => (
          <section key={g.cat.id} className="examples-section" id={`excat-${g.cat.id}`}>
            <h3 className="examples-section__title">
              <span>{g.cat.name}</span>
              <small>{g.cat.brief}</small>
              <em>{g.items.length} 题</em>
            </h3>
            {g.items.map((ex) => (
              <ExampleCard key={ex.id} ex={ex} categories={categories} formulaMap={formulaMap} />
            ))}
          </section>
        ))
      )}

      <p className="examples-hint">
        提示：先自己想，再点「显示解答」核对分步过程。点关联公式可跳到公式手册。
      </p>
    </div>
  );
}

interface ExampleCardProps {
  ex: Example;
  categories: FormulaCategory[];
  formulaMap: Record<string, Formula>;
}

/** 单题卡片 */
function ExampleCard({ ex, categories, formulaMap }: ExampleCardProps) {
  const [open, setOpen] = useState(false);
  const [popupFormula, setPopupFormula] = useState<Formula | null>(null);
  const done = useProgressStore((s) => s.isExampleDone(ex.id));
  const setExampleDone = useProgressStore((s) => s.setExampleDone);
  const catName = categories.find((c) => c.id === ex.cat)?.name ?? "";

  useEffect(() => {
    if (!popupFormula) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopupFormula(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [popupFormula]);

  return (
    <article className="example" id={`ex-${ex.id}`} data-done={done}>
      <header className="example__head">
        {ex.type && <span className="example__type">{ex.type}</span>}
        <span className="example__cat">{catName}</span>
        <Button
          variant="ghost"
          size="sm"
          className="example__done"
          data-done={done}
          onClick={() => setExampleDone(ex.id, !done)}
        >
          {done ? "✓ 已完成" : "标记完成"}
        </Button>
      </header>

      <h4 className="example__title">{ex.title}</h4>

      <div
        className="example__problem"
        dangerouslySetInnerHTML={{ __html: renderRichText(ex.problem) }}
      />

      <Button
        variant="ghost"
        size="sm"
        className="example__toggle"
        aria-expanded={open}
        leftIcon={<ChevronDown size={12} className={open ? "" : "rotate-[-90deg]"} />}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "收起解答" : "显示解答"}
        <span className="example__toggle-count">{ex.steps.length} 步</span>
      </Button>

      {open && (
        <div className="example__solution">
          <ol className="example__steps">
            {ex.steps.map((s, i) => (
              <li className="example__step" key={i}>
                <span
                  className="example__step-text"
                  dangerouslySetInnerHTML={{ __html: renderRichText(s.text) }}
                />
                {s.latex && (
                  <div
                    className="example__step-math"
                    dangerouslySetInnerHTML={{ __html: renderDisplay(s.latex) }}
                  />
                )}
              </li>
            ))}
          </ol>

          {ex.answer && (
            <div className="example__answer">
              <span className="example__answer-label">答案</span>
              <div
                className="example__answer-math"
                dangerouslySetInnerHTML={{ __html: renderDisplay(ex.answer) }}
              />
            </div>
          )}

          {ex.related && ex.related.length > 0 && (
            <div className="example__related">
              <span className="example__related-label">相关公式：</span>
              {ex.related.map((fid) => {
                const f = formulaMap[fid];
                return f ? (
                  <Button
                    key={fid}
                    variant="outline"
                    size="sm"
                    className="example__related-link"
                    onClick={() => setPopupFormula(f)}
                  >
                    {f.title}
                  </Button>
                ) : (
                  <span key={fid} className="example__related-link is-dangling">
                    {fid}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {popupFormula &&
        createPortal(
          <>
            <div
              className="formula-popup-backdrop"
              onClick={() => setPopupFormula(null)}
              aria-hidden="true"
            />
            <div className="formula-popup" role="dialog" aria-modal="true">
              <IconButton
                tone="muted"
                className="formula-popup__close"
                aria-label="关闭"
                onClick={() => setPopupFormula(null)}
              >
                <X size={16} />
              </IconButton>
              <h4 className="formula-popup__title">{popupFormula.title}</h4>
              <div
                className="formula-popup__math"
                dangerouslySetInnerHTML={{ __html: renderDisplay(popupFormula.latex) }}
              />
              {popupFormula.note && <p className="formula-popup__note">{popupFormula.note}</p>}
            </div>
          </>,
          document.body
        )}
    </article>
  );
}
