/**
 * Word-wall geometry (pure functions, no React).
 *
 * Equal-size axis-aligned rectangles fit at most `floor(W/cardW) * floor(H/cardH)`
 * without overlap; `maxFit + 1` cards must overlap by the pigeonhole principle.
 * Cards are placed one per grid cell and jittered inside the cell's slack, so
 * layouts are guaranteed non-overlapping yet still look scattered. All output
 * is deterministic for a given (layout, count, seed) triple.
 */

export interface WallLayout {
  W: number;
  H: number;
  maxCols: number;
  maxRows: number;
  /** Maximum non-overlapping card count (= overlap threshold − 1). */
  maxFit: number;
}

export interface CardPlacement {
  x: number;
  y: number;
}

/** mulberry32 — small fast PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a-style hash of several integers. */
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
  return CARD_SIZE_TIERS.find((tier) => W >= tier.minWidth)?.size ?? { w: 140, h: 145 };
}

interface GridPlan {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
}

/**
 * Plan a near-square grid with the largest possible cells for `count` cards.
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

function swap(cells: number[], i: number, j: number): void {
  const a = cells[i];
  const b = cells[j];
  if (a === undefined || b === undefined) return;
  cells[i] = b;
  cells[j] = a;
}

/**
 * Produce `count` random non-overlapping placements.
 *
 * @param seed changes the layout (used when switching batch / reshuffling)
 */
export function generatePlacements(
  layout: WallLayout,
  count: number,
  cardW: number,
  cardH: number,
  seed: number
): CardPlacement[] {
  if (layout.maxFit <= 0) return [];
  const n = Math.max(0, Math.min(count, layout.maxFit));
  if (n === 0) return [];

  const { cols, rows, cellW, cellH } = planGrid(layout, n);
  const rand = mulberry32(seed);

  const cells = Array.from({ length: cols * rows }, (_, index) => index);
  for (let i = cells.length - 1; i > 0; i--) {
    swap(cells, i, Math.floor(rand() * (i + 1)));
  }

  const jitterX = Math.max(0, cellW - cardW);
  const jitterY = Math.max(0, cellH - cardH);

  return cells.slice(0, n).map((cellIndex) => {
    const col = cellIndex % cols;
    const row = Math.floor(cellIndex / cols);
    return {
      x: col * cellW + rand() * jitterX,
      y: row * cellH + rand() * jitterY,
    };
  });
}
