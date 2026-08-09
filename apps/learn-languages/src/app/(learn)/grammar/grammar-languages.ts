/**
 * 支持的语法语言。
 *
 * 语法板块是多语言容器（产品决策）：维语是第一种语言，其余为占位，
 * 内容上线前会 404。新增一种语言：
 *   1. 在此把 `available: true`
 *   2. 创建 `src/data/grammar/{slug}/`，含 manifest + 内容 JSON
 *   3. 在 `src/lib/grammar/` 加 `get{Lang}AllPages()` + `get{Lang}Manifest()`
 *   4. 在 `[language]/page.tsx` 中分派
 */

export interface GrammarLanguageOption {
  /** `/grammar/` 下的 URL 段。 */
  value: string;
  /** 展示标签（磁贴顶部大字）。 */
  label: string;
  /** 强调色（与首页 LinkArea 磁贴调色板一致）。 */
  color: string;
  /** 该语言是否已发布内容。 */
  available: boolean;
}

export const GRAMMAR_LANGUAGES: GrammarLanguageOption[] = [
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d", available: true },
  { value: "english", label: "ABC", color: "#578aad", available: false },
  { value: "japanese", label: "あいうえお", color: "#a56068", available: false },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486", available: false },
];
