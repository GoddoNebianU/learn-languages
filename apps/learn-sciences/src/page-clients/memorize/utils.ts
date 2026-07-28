/** MemorizeClient 内部纯工具（无 React 依赖，便于单测）。 */

export const SPACE = " ";
export const ENTER = "Enter";

/** 判断事件目标是否在可编辑控件里（键盘快捷键需放行）。 */
export function isEditableTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
}

/** 线性同余 seeded 随机（给定 seed 产生稳定打乱）。seed=0 视为不打乱，调用方需自行判定。 */
export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const out = [...arr];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
