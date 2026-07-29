/* ==========================================================================
 * FormulaSections.tsx — 公式手册页的列表/分组渲染
 * 从 FormulaPage 抽出：分类节渲染、空态、筛选高亮。
 *
 * 空态文案走 messages.formula（无匹配 / 提示）。
 * ========================================================================== */
import { useTranslations } from "next-intl";
import type { Formula, FormulaCategory, SymbolDict } from "../data/types";
import { SearchX } from "lucide-react";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { FormulaCard } from "./FormulaCard";

function regEscape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(s: string): string {
  return String(s).replace(
    /[&<>]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string
  );
}

function highlightHtml(text: string, query: string): string {
  const escaped = escapeHtml(text);
  if (!query) return escaped;
  const re = new RegExp(`(${regEscape(query)})`, "gi");
  return escaped.replace(re, "<mark>$1</mark>");
}

/** 公式是否匹配查询（标题 / 说明 / 符号 name+desc） */
function matchFormula(f: Formula, symbols: SymbolDict, q: string): boolean {
  if (!q) return true;
  const hay = (f.title + " " + (f.note ?? "")).toLowerCase();
  if (hay.includes(q)) return true;
  for (const tok of f.symbols) {
    const def = symbols[tok];
    if (!def) continue;
    if (
      def.name.toLowerCase().includes(q) ||
      def.desc.toLowerCase().includes(q) ||
      tok.toLowerCase().includes(q)
    ) {
      return true;
    }
  }
  return false;
}

interface FormulaSectionProps {
  category: FormulaCategory;
  formulas: Formula[];
  symbols: SymbolDict;
  filterText: string;
}

/** 单个分类节（已过滤后的公式列表） */
export function FormulaSection({ category, formulas, symbols, filterText }: FormulaSectionProps) {
  return (
    <section
      key={category.id}
      className="fields-section"
      id={`cat-${category.id}`}
      data-cat={category.id}
    >
      <header className="fields-section__head">
        <h3
          className="fields-section__title"
          dangerouslySetInnerHTML={{
            __html: highlightHtml(category.name, filterText),
          }}
        />
        <p className="fields-section__brief">{category.brief}</p>
      </header>
      {formulas.map((f) => (
        <FormulaCard key={f.id} formula={f} symbols={symbols} />
      ))}
    </section>
  );
}

interface FormulaSectionListProps {
  categories: FormulaCategory[];
  formulas: Formula[];
  symbols: SymbolDict;
  query: string;
  filterText: string;
}

/** 全部分类节 + 无匹配空态 */
export function FormulaSectionList({
  categories,
  formulas,
  symbols,
  query,
  filterText,
}: FormulaSectionListProps) {
  const t = useTranslations("formula");
  const visible = categories.map((c) => ({
    c,
    fs: formulas.filter((f) => f.cat === c.id && matchFormula(f, symbols, query)),
  }));
  const any = visible.some(({ fs }) => fs.length > 0);
  return (
    <>
      {visible.map(({ c, fs }) =>
        fs.length ? (
          <FormulaSection
            key={c.id}
            category={c}
            formulas={fs}
            symbols={symbols}
            filterText={filterText}
          />
        ) : null
      )}
      {query && !any && (
        <EmptyState
          icon={<SearchX size={24} />}
          title={t("noMatch")}
          description={t("noMatchHint")}
        />
      )}
    </>
  );
}
