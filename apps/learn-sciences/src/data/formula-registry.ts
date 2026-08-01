/* ==========================================================================
 * formula-registry.ts — 公式视图注册表（数据驱动）
 * 迁移自 legacy/js/formula-views.js 的注册思想。
 * 新增一个公式科目只需在 FORMULA_VIEWS 里加一项。
 *
 * 注意：视图的展示文案（title / subtitle / entryLabel / entryTitle）已外移到
 * messages/{locale}.json 的 formulaViews 命名空间（按 view.id 取键），本文件只
 * 保留数据（categories / formulas / symbols）。subtitle 的公式/符号计数由组件
 * 端从 data 计算后传入 ICU 占位符 {formulaCount} / {symbolCount}。
 * ========================================================================== */
import {
  FIELDS_CATEGORIES,
  FIELDS_FORMULAS,
  FIELDS_SYMBOLS,
  ZIKONG_CATEGORIES,
  ZIKONG_FORMULAS,
  ZIKONG_SYMBOLS,
} from "./content";
import type { FormulaCategory, Formula as FormulaT, SymbolDict } from "./types";

/** 公式视图配置（纯数据：展示文案由 messages 提供） */
export interface FormulaView {
  /** 唯一标识，同时是 messages.formulaViews 下的子键 */
  id: string;
  /** App Router 路由前缀（不含 [locale]），如 'fields' → /{locale}/fields */
  routeName: string;
  /** 科目主题（data-subject 值，驱动主题色） */
  subject: "fields" | "zikong";
  /** 数据集 */
  data: {
    categories: FormulaCategory[];
    formulas: FormulaT[];
    symbols: SymbolDict;
  };
}

export const FORMULA_VIEWS: FormulaView[] = [
  {
    id: "fields",
    routeName: "fields",
    subject: "fields",
    data: {
      categories: FIELDS_CATEGORIES,
      formulas: FIELDS_FORMULAS,
      symbols: FIELDS_SYMBOLS,
    },
  },
  {
    id: "zikong-formula",
    routeName: "zikong-formulas",
    subject: "zikong",
    data: {
      categories: ZIKONG_CATEGORIES,
      formulas: ZIKONG_FORMULAS,
      symbols: ZIKONG_SYMBOLS,
    },
  },
];

/** 按 routeName 取公式视图 */
export function getFormulaView(routeName: string): FormulaView | null {
  return FORMULA_VIEWS.find((v) => v.routeName === routeName) ?? null;
}
