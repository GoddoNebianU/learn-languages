/**
 * 单步指数平滑（推荐）
 * @param prev 上一次平滑值
 * @param current 当前值
 * @param alpha 平滑系数
 */
export function emaStep(prev: number, current: number, alpha: number): number {
  if (alpha <= 0 || alpha > 1) {
    throw new Error("alpha must be in (0, 1]");
  }

  return alpha * current + (1 - alpha) * prev;
}

/**
 * 加权指数平滑（实时/离线音高共用）。
 *
 * 将 newValue 推入 buf（就地修改：push + 超出 windowSize 时 shift 最旧），
 * 然后计算以 (1-α)^(N-i) 衰减的加权平均。最新值的权重接近 1（α 小时），
 * 越老的值权重越低。
 *
 * @param buf 历史值数组（就地修改）
 * @param newValue 新采样的值
 * @param windowSize 最大窗口长度（超出则 shift 最旧）
 * @param alpha 衰减系数，权重为 (1-α)^(N-i)
 * @returns 加权平均
 */
export function smoothPitchBuffer(
  buf: number[],
  newValue: number,
  windowSize: number,
  alpha: number,
): number {
  buf.push(newValue);
  if (buf.length > windowSize) {
    buf.shift();
  }
  const N = buf.length;
  const ws = Array.from({ length: N }).map((_, i) =>
    Math.pow(1 - alpha, N - i),
  );
  return (
    buf.reduce((p, v, i) => p + v * ws[i]!, 0) / ws.reduce((p, v) => p + v, 0)
  );
}
