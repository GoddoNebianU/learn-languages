/**
 * 墓碑短语注册表（源码 / 文档共用唯一真源）。历史归 git，当前内容只描述当前事实。
 * 每个短语声明适用 scope；同一 scope 内按注册顺序匹配，与原逐条正则行为一致。
 */
export type TombstoneScope = "src" | "docs";

interface TombstoneRule {
  readonly phrase: string;
  readonly scopes: readonly TombstoneScope[];
}

const RULES: readonly TombstoneRule[] = [
  { phrase: "已删除", scopes: ["src"] },
  { phrase: "已移除", scopes: ["src"] },
  { phrase: "已废弃", scopes: ["src", "docs"] },
  { phrase: "曾是", scopes: ["src"] },
  { phrase: "迁移自", scopes: ["src"] },
  { phrase: "迁移前", scopes: ["src"] },
  { phrase: "移植自", scopes: ["src"] },
  { phrase: "逐字移植", scopes: ["src"] },
  { phrase: "旧实现", scopes: ["src"] },
  { phrase: "旧版", scopes: ["src"] },
  { phrase: "原先在", scopes: ["src"] },
  { phrase: "后续 wave", scopes: ["src"] },
  { phrase: "墓碑", scopes: ["src"] },
  { phrase: "tombstone", scopes: ["src"] },
  { phrase: "migrated from", scopes: ["src"] },
  { phrase: "ported from", scopes: ["src"] },
  { phrase: "old implementation", scopes: ["src"] },
  { phrase: "待清理", scopes: ["docs"] },
  { phrase: "暂未使用", scopes: ["docs"] },
  { phrase: "无害可留", scopes: ["docs"] },
  { phrase: "待迁移", scopes: ["docs"] },
  { phrase: "历史遗留", scopes: ["docs"] },
  { phrase: "DEPRECATED", scopes: ["docs"] },
  { phrase: "TODO", scopes: ["docs"] },
  { phrase: "FIXME", scopes: ["docs"] },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compile(scope: TombstoneScope): RegExp {
  const alternation = RULES.filter((rule) => rule.scopes.includes(scope))
    .map((rule) => escapeRegExp(rule.phrase))
    .join("|");
  return new RegExp(alternation, scope === "src" ? "i" : "");
}

const PATTERNS: Record<TombstoneScope, RegExp> = {
  src: compile("src"),
  docs: compile("docs"),
};

/** 返回首个命中的墓碑短语；无命中返回 null。 */
export function findTombstone(
  text: string,
  scope: TombstoneScope,
): string | null {
  return text.match(PATTERNS[scope])?.[0] ?? null;
}
