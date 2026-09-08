/* ==========================================================================
 * katex.ts — KaTeX 渲染辅助（聚合入口）
 * 实现拆分到：
 *   - render.ts        display/inline 渲染 + 共享 escapeHtml
 *   - protect-math.ts  markdown 公式保护 + restoreAndRenderMath/renderMathInElement
 * 对外导出（renderDisplay / renderInline / protectMath /
 * restoreAndRenderMath）。
 * ========================================================================== */
export { renderDisplay, renderInline } from "./render";
export { protectMath, restoreAndRenderMath } from "./protect-math";
