/* ==========================================================================
 * content.ts — 知识内容加载层（content/ → 类型化导出）
 *
 * 职责：把 content/ 下的 JSON 数据（公式/符号/例题/分类）加载、按分类顺序
 * 拼装、类型断言后，以消费端熟悉的同名导出（FIELDS_FORMULAS 等）暴露。
 *
 * 设计要点：
 *   - 公式与例题均按分类拆成单独 JSON 文件；用 Node fs 自动发现整个目录，
 *     新增分类只需加一个 JSON 文件，无需改本文件（真正的数据驱动）。
 *   - 拼装顺序遵循 categories.json 的分类顺序，保证展示顺序稳定。
 *   - 类型由 ./types 的 schema 约束；JSON 经断言接入。
 *
 * 运行环境约束（Next.js static export）：
 *   本模块顶层使用 Node fs，只能在 server 代码（app/ 页面或 server-only 模块）
 *   中被 import。client 组件请通过 props 接收已加载的数据，切勿直接 import
 *   本模块——webpack 会拒绝把 fs 打进 client bundle。
 * ========================================================================== */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Example, Formula, FormulaCategory, SymbolDict } from "./types";
import fieldsCats from "../../content/fields/categories.json";
import fieldsSyms from "../../content/fields/symbols.json";
import modianCats from "../../content/modian/categories.json";
import modianSyms from "../../content/modian/symbols.json";
import zikongCats from "../../content/zikong/categories.json";
import zikongSyms from "../../content/zikong/symbols.json";

const CONTENT_ROOT = join(process.cwd(), "content");

/**
 * 构建时读取某子目录下所有 .json 文件，返回 { 文件名 → 解析后内容 }。
 * 用于替代 import.meta.glob eager：在 server 端一次性加载分类文件。
 */
function readJsonDir(subdir: string): Record<string, unknown> {
  const dir = join(CONTENT_ROOT, subdir);
  const out: Record<string, unknown> = {};
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const full = join(dir, name);
    const raw = readFileSync(full, "utf8");
    out[name] = JSON.parse(raw);
  }
  return out;
}

const FIELDS_FORMULA_FILES = readJsonDir("fields/formulas") as Record<string, Formula[]>;
const FIELDS_EXAMPLE_FILES = readJsonDir("fields/examples") as Record<string, Example[]>;
const MODIAN_FORMULA_FILES = readJsonDir("modian/formulas") as Record<string, Formula[]>;
const ZIKONG_FORMULA_FILES = readJsonDir("zikong/formulas") as Record<string, Formula[]>;

/** 按 categories 顺序拼装某子目录下的条目（公式/例题通用）；缺失文件给出告警 */
function assembleByCategory<T extends { cat: string }>(
  cats: FormulaCategory[],
  files: Record<string, T[]>,
  subdir: string,
  label: string
): T[] {
  const out: T[] = [];
  for (const c of cats) {
    const fileName = `${c.id}.json`;
    if (fileName in files) {
      out.push(...files[fileName]);
    } else {
      console.warn(`[content:${label}] 缺少分类文件: content/${label}/${subdir}/${fileName}`);
    }
  }
  return out;
}

/* ---------------- 电磁场 ---------------- */
export const FIELDS_CATEGORIES = fieldsCats as FormulaCategory[];
export const FIELDS_SYMBOLS = fieldsSyms as unknown as SymbolDict;
export const FIELDS_FORMULAS = assembleByCategory(
  FIELDS_CATEGORIES,
  FIELDS_FORMULA_FILES,
  "formulas",
  "fields"
);
export const FIELDS_EXAMPLES = assembleByCategory(
  FIELDS_CATEGORIES,
  FIELDS_EXAMPLE_FILES,
  "examples",
  "fields"
);

/* ---------------- 模电 ---------------- */
export const MODIAN_CATEGORIES = modianCats as FormulaCategory[];
export const MODIAN_SYMBOLS = modianSyms as unknown as SymbolDict;
export const MODIAN_FORMULAS = assembleByCategory(
  MODIAN_CATEGORIES,
  MODIAN_FORMULA_FILES,
  "formulas",
  "modian"
);

/* ---------------- 自动控制原理 ---------------- */
export const ZIKONG_CATEGORIES = zikongCats as FormulaCategory[];
export const ZIKONG_SYMBOLS = zikongSyms as unknown as SymbolDict;
export const ZIKONG_FORMULAS = assembleByCategory(
  ZIKONG_CATEGORIES,
  ZIKONG_FORMULA_FILES,
  "formulas",
  "zikong"
);
