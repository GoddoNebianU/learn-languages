"use client";
/* ==========================================================================
 * FormulaClient.tsx — 公式手册页（数据驱动）的 client 部分
 * 路由 /<routeName>[/<catId>]，routeName ∈ {fields, zikong-formulas}。
 * 职责：
 *   - 取公式视图配置（分类/公式/符号字典）
 *   - 设 <html data-subject>（主题色：fields 紫灰 / zikong 暖灰）
 *   - 工具条（返回 + 标题 + 筛选 + ★收藏切换）+ 左分类导航 + 右公式区
 *   - 符号点击委托：.sym → KID → token → 弹窗
 *   - 滚动联动高亮（FormulaNav scrollspy）
 *   - 搜索范围：标题 / 说明 / 符号 name+desc（symbolsDict）；命中高亮
 *   - ★收藏 模式：跨所有公式视图展示已收藏公式，按视图分组
 * 列表/分组/空态渲染见 components/FormulaSections.tsx。
 * 迁移自 legacy/js/formula-view.js + formula-core.js 的 mountFormulaPage。
 *
 * react-router-dom → next：useParams → next/navigation useParams。
 * 数据（view + allViews）由 server 端 page.tsx 通过 props 传入（content.ts
 * 现为 server-only，client 不能直接 import）。
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import { Search, Star, X } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import type { SymbolDef } from "../data/types";
import type { FormulaView } from "../data/formula-registry";
import { getRegistry } from "../lib/markupSymbols";
import { FormulaNav } from "../components/FormulaNav";
import { PageHeader } from "../components/PageHeader";
import { SymbolPopover } from "../components/SymbolPopover";
import { FormulaSectionList, FavoriteSectionList } from "../components/FormulaSections";
import { useFavoriteStore } from "../store/useFavoriteStore";

interface FormulaClientProps {
  /** 当前路由对应的公式视图数据（server 端按 routeName 解析后传入） */
  view: FormulaView;
  /** 全部公式视图（收藏模式下跨视图展示用） */
  allViews: FormulaView[];
}

export function FormulaClient({ view, allViews }: FormulaClientProps) {
  const params = useParams<{ catId?: string }>();
  const catId = params?.catId;

  const [activeCat, setActiveCat] = useState<string>(catId ?? "");
  const [filter, setFilter] = useState("");
  const [favMode, setFavMode] = useState(false);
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

  const favList = useFavoriteStore(useShallow((s) => s.formulaList()));
  const favCount = useFavoriteStore((s) => s.count);

  useEffect(() => {
    document.documentElement.setAttribute("data-subject", view.subject);
    document.title = `${view.title} · 公式手册 · 电子技术基础考纲`;
  }, [view]);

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

  const enterFavMode = () => {
    setFavMode(true);
    setFilter("");
    window.scrollTo({ top: 0 });
  };
  const exitFavMode = () => {
    setFavMode(false);
    window.scrollTo({ top: 0 });
  };

  // 收藏模式下：跨视图收集已收藏公式，按视图分组
  const favGroups = favMode
    ? allViews
        .map((v) => {
          const ids = new Set(favList.filter((f) => f.viewId === v.id).map((f) => f.formulaId));
          const fs = v.data.formulas.filter((f) => ids.has(f.id));
          return { view: v, formulas: fs };
        })
        .filter((g) => g.formulas.length > 0)
    : [];

  return (
    <div className="fields-root">
      <PageHeader
        sticky
        title={favMode ? "★ 收藏公式" : view.title}
        subtitle={favMode ? `跨科目 · 共 ${favList.length} 式` : view.subtitle}
      >
        <Button
          variant="ghost"
          size="sm"
          className="fields-fav-toggle"
          data-active={favMode}
          onClick={favMode ? exitFavMode : enterFavMode}
          title={favMode ? "退出收藏视图" : "查看收藏的公式"}
          leftIcon={
            <Star
              size={14}
              strokeWidth={1.6}
              fill={favMode ? "currentColor" : "none"}
              aria-hidden="true"
            />
          }
        >
          收藏
          {favCount > 0 && <em className="fields-fav-toggle__count">{favCount}</em>}
        </Button>
        {!favMode && (
          <div className="fields-search">
            <Input
              className="fields-search__input"
              containerClassName="fields-search__input-wrap"
              type="text"
              size="sm"
              variant="bordered"
              placeholder="搜索标题 / 说明 / 符号…"
              autoComplete="off"
              spellCheck={false}
              aria-label="筛选公式"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              leftIcon={<Search size={15} />}
            />
            {filter && (
              <IconButton
                tone="muted"
                className="fields-search__clear"
                aria-label="清空筛选"
                size={14}
                onClick={() => setFilter("")}
              >
                <X />
              </IconButton>
            )}
          </div>
        )}
      </PageHeader>

      <div className="fields-body">
        {!favMode && (
          <FormulaNav
            categories={categories}
            formulas={formulas}
            activeCat={activeCat}
            onNavigate={onNavigate}
            onHighlight={onHighlight}
          />
        )}
        <div
          className={`fields-main ${favMode ? "fields-main--fav" : ""}`}
          ref={mainRef}
          onClick={onContainerClick}
        >
          {favMode ? (
            <FavoriteSectionList groups={favGroups} />
          ) : (
            <FormulaSectionList
              categories={categories}
              formulas={formulas}
              symbols={symbols}
              viewId={view.id}
              query={q}
              filterText={trimmedFilter}
            />
          )}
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
