"use client";
/* ==========================================================================
 * FormulaClient.tsx — 公式手册页（数据驱动）的 client 部分
 * 路由 /{locale}/<routeName>[/<catId>]，routeName ∈ {fields, zikong-formulas}。
 * 职责：
 *   - 取公式视图配置（分类/公式/符号字典）
 *   - 设 <html data-subject>（主题色：fields 紫灰 / zikong 暖灰）
 *   - 工具条（返回 + 标题 + 筛选）+ 左分类导航 + 右公式区
 *   - 符号点击委托：.sym → KID → token → 弹窗
 *   - 滚动联动高亮（FormulaNav scrollspy）
 *   - 搜索范围：标题 / 说明 / 符号 name+desc（symbolsDict）；命中高亮
 *
 * 视图标题/副标题来自 messages.formulaViews（按 view.id），副标题的公式/符号计数
 * 由本组件从 view.data 计算后注入 ICU 占位符。
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import type { SymbolDef } from "../data/types";
import type { FormulaView } from "../data/formula-registry";
import { getRegistry } from "../lib/markupSymbols";
import { FormulaNav } from "../components/FormulaNav";
import { PageHeader } from "../components/PageHeader";
import { SymbolPopover } from "../components/SymbolPopover";
import { FormulaSectionList } from "../components/FormulaSections";

// formulaViews 消息键的静态索引：view.id（registry 数据）→ messages 点分 key。
// 不直接拼模板串，是为了让 i18n 死键检查（scripts/lint/find-unused-i18n-keys.ts
// 的 constStrRecords 分支）能静态解析出全部可能的键；新增视图时需同步扩展。
const VIEW_TITLE_KEYS: Record<string, string> = {
  fields: "fields.title",
  "zikong-formula": "zikong-formula.title",
};
const VIEW_SUBTITLE_KEYS: Record<string, string> = {
  fields: "fields.subtitle",
  "zikong-formula": "zikong-formula.subtitle",
};

interface FormulaClientProps {
  /** 当前路由对应的公式视图数据（server 端按 routeName 解析后传入） */
  view: FormulaView;
}

export function FormulaClient({ view }: FormulaClientProps) {
  const params = useParams<{ catId?: string }>();
  const catId = params?.catId;

  const [activeCat, setActiveCat] = useState<string>(catId ?? "");
  const [filter, setFilter] = useState("");
  const [popover, setPopover] = useState<{
    token: string;
    def: SymbolDef;
    anchor: HTMLElement;
  } | null>(null);

  // URL catId 变化 → 同步 activeCat（state-during-render 模式：避免 setState in effect）。
  const [lastUrlCatId, setLastUrlCatId] = useState<string | undefined>(catId);
  if (catId !== lastUrlCatId) {
    setLastUrlCatId(catId);
    if (catId) setActiveCat(catId);
  }

  const mainRef = useRef<HTMLDivElement>(null);

  const { categories, formulas, symbols } = view.data;
  const registry = getRegistry(symbols);

  const t = useTranslations("formula");
  const tFV = useTranslations("formulaViews");
  const viewTitle = tFV(VIEW_TITLE_KEYS[view.id]);
  const viewSubtitle = tFV(VIEW_SUBTITLE_KEYS[view.id], {
    formulaCount: formulas.length,
    symbolCount: Object.keys(symbols).length,
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-subject", view.subject);
    document.title = t("docTitle", { title: viewTitle });
  }, [view, t, viewTitle]);

  // catId 变化的副作用（滚动定位）：useEffect 只做 DOM 操作，不调 setState。
  useEffect(() => {
    if (!catId) return;
    const el = document.getElementById(`cat-${CSS.escape(catId)}`);
    if (el) el.scrollIntoView({ behavior: "auto", block: "start" });
  }, [catId]);

  const onNavigate = (cId: string) => {
    setActiveCat(cId);
    const el = document.getElementById(`cat-${CSS.escape(cId)}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // scrollspy 回调：仅更新高亮，绝不触发滚动（否则会覆盖用户点击的目标分类）
  const onHighlight = (cId: string) => {
    setActiveCat(cId);
  };

  const onContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!registry) return;
    const target = e.target as HTMLElement;
    const sym = target.closest(".sym") as HTMLElement | null;
    if (!sym) return;
    e.preventDefault();
    e.stopPropagation();
    const cls = sym.getAttribute("class") || "";
    const m = cls.match(/sym-([A-Za-z0-9_-]+)/);
    if (!m) return;
    const token = registry.resolve(m[1]);
    if (!token) return;
    const def = symbols[token];
    if (def) setPopover({ token, def, anchor: sym });
  };

  const q = filter.trim().toLowerCase();
  const trimmedFilter = filter.trim();

  return (
    <div className="fields-root">
      <PageHeader sticky title={viewTitle} subtitle={viewSubtitle}>
        <div className="fields-search">
          <Input
            className="fields-search__input"
            containerClassName="fields-search__input-wrap"
            type="text"
            size="sm"
            variant="bordered"
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            spellCheck={false}
            aria-label={t("searchAria")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            leftIcon={<Search size={15} />}
          />
          {filter && (
            <IconButton
              tone="muted"
              className="fields-search__clear"
              aria-label={t("clearAria")}
              size={14}
              onClick={() => setFilter("")}
            >
              <X />
            </IconButton>
          )}
        </div>
      </PageHeader>

      <div className="fields-body">
        <FormulaNav
          categories={categories}
          formulas={formulas}
          activeCat={activeCat}
          onNavigate={onNavigate}
          onHighlight={onHighlight}
        />
        <div className="fields-main" ref={mainRef} onClick={onContainerClick}>
          <FormulaSectionList
            categories={categories}
            formulas={formulas}
            symbols={symbols}
            query={q}
            filterText={trimmedFilter}
          />
        </div>
      </div>

      <SymbolPopover
        def={popover?.def ?? null}
        token={popover?.token ?? null}
        anchor={popover?.anchor ?? null}
        onClose={() => setPopover(null)}
      />
    </div>
  );
}
