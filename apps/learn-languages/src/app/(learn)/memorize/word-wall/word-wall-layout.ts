/**
 * 词墙几何布局（纯函数，零 React 依赖，可独立单测）。
 *
 * ## 核心定理（决定 seekbar 上限）
 * 卡片为统一 `cardW × cardH` 轴对齐矩形，放入 `W × H` 容器。
 * 等大轴对齐矩形的最密铺法是网格：
 *   - 最大无重叠可放置数 maxFit = floor(W/cardW) × floor(H/cardH)
 *   - 当数量 = maxFit + 1 时，重叠必然发生（鸽巢原理）
 * 故「恰好必然重叠的卡片数 − 1」= maxFit。
 *
 * ## 疏密自适应布局（既不重叠又不像网格）
 * 把容器划为 `cols × rows` 个铺满 cell（cellW = W/cols ≥ cardW），
 * 卡片落在唯一 cell 内并在 cell 余量内抖动 → cell 两两不交 ⇒ 必不重叠。
 *
 * 关键：cell 数量按「实际要放 N 张」规划，而非永远取最密的 maxFit 网格：
 *   - N 远小于 maxFit → 选 cols/rows 使 cell 尽量大、近似正方 → 抖动空间大，散落感强
 *   - N 趋近 maxFit   → 网格自动收紧 → 必然接近最密铺（此时本就该像网格）
 * 网格按容器宽高比规划，cell 始终 ≥ 卡片，保证无重叠与上限不变。
 *
 * ## 确定性
 * 抖动与 cell 选择由 seeded PRNG 驱动，输出完全由 (layout, count, seed) 决定，
 * 便于快照测试；调用方在「换批」或「重新排列」时改变 seed 即得新布局。
 */

export interface WallLayout {
  W: number;
  H: number;
  maxCols: number;
  maxRows: number;
  /** 最大无重叠卡片数（必然重叠阈值 − 1）= maxCols × maxRows。 */
  maxFit: number;
}

export interface CardPlacement {
  x: number;
  y: number;
}

/** mulberry32 — 轻量快速 PRNG，给定 32 位种子返回 [0,1) 伪随机发生器。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 风格哈希：把若干整数压成一个种子。 */
export function hashSeed(...nums: number[]): number {
  let h = 2166136261;
  for (const n of nums) {
    h ^= n >>> 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function computeLayout(W: number, H: number, cardW: number, cardH: number): WallLayout {
  const safeCardW = Math.max(1, cardW);
  const safeCardH = Math.max(1, cardH);
  const maxCols = W > 0 ? Math.floor(W / safeCardW) : 0;
  const maxRows = H > 0 ? Math.floor(H / safeCardH) : 0;
  return { W, H, maxCols, maxRows, maxFit: maxCols * maxRows };
}

export interface CardSize {
  w: number;
  h: number;
}

const CARD_SIZE_TIERS: { minWidth: number; size: CardSize }[] = [
  { minWidth: 1100, size: { w: 300, h: 220 } },
  { minWidth: 800, size: { w: 250, h: 195 } },
  { minWidth: 560, size: { w: 215, h: 180 } },
  { minWidth: 400, size: { w: 175, h: 160 } },
  { minWidth: 0, size: { w: 140, h: 145 } },
];

export function computeCardSize(W: number): CardSize {
  return CARD_SIZE_TIERS.find((tier) => W >= tier.minWidth)!.size;
}

interface GridPlan {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
}

/**
 * 为 `count` 张卡片规划近似正方、cell 尽量大的网格。
 *
 * 按容器宽高比选 cols，再补足 rows；始终满足 cell ≥ 卡片且 cell 总数 ≥ count。
 */
function planGrid(layout: WallLayout, count: number): GridPlan {
  const { W, H, maxCols, maxRows } = layout;
  if (maxCols <= 0 || maxRows <= 0) return { cols: 0, rows: 0, cellW: 0, cellH: 0 };

  const n = Math.max(1, Math.min(count, maxCols * maxRows));
  const aspect = H > 0 ? W / H : 1;

  let cols = Math.max(1, Math.min(maxCols, Math.ceil(Math.sqrt(n * aspect))));
  let rows = Math.max(1, Math.min(maxRows, Math.ceil(n / cols)));
  while (cols < maxCols && cols * rows < n) cols++;
  while (rows < maxRows && cols * rows < n) rows++;

  return { cols, rows, cellW: W / cols, cellH: H / rows };
}

/**
 * 生成 `count` 张卡片的随机无重叠坐标。
 *
 * @param seed 排布种子：换批或重新排列时改变它即得新布局
 */
export function generatePlacements(
  layout: WallLayout,
  count: number,
  cardW: number,
  cardH: number,
  seed: number,
): CardPlacement[] {
  if (layout.maxFit <= 0) return [];
  const n = Math.max(0, Math.min(count, layout.maxFit));
  if (n === 0) return [];

  const { cols, rows, cellW, cellH } = planGrid(layout, n);
  const rand = mulberry32(seed);

  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const jitterX = Math.max(0, cellW - cardW);
  const jitterY = Math.max(0, cellH - cardH);

  return cells.slice(0, n).map((cellIdx) => {
    const col = cellIdx % cols;
    const row = Math.floor(cellIdx / cols);
    return {
      x: col * cellW + rand() * jitterX,
      y: row * cellH + rand() * jitterY,
    };
  });
}
