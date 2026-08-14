/**
 * 打卡模块（T23）的 service 层 DTO + 纯的无副作用领域函数。镜像 sync/room 的
 * 三层纪律：每个可测规则在这里，不 import 任何东西（无 db/auth/env/config），
 * 由 vitest 在无 DATABASE_URL/BETTER_AUTH_SECRET 下单测（见 AGENTS.md
 * 「架构不变量 · 测试纪律」）。
 *
 * 这些函数编码了 submitCheckIn（客户端提交的自评）共享的打卡校验规则，独立于
 * DB 测试：
 *   - isValidRating          : [0, 5] 内的整数
 *   - isNoteRequired         : rating > 0 → 必须描述学了什么
 *   - normalizeNote          : trim；空时为 null
 *   - isNoteFilled           : （trim 后的）note 是否满足规则？
 *   - isWithinCheckInWindow  : slotEnd 在 (now − window, now]（下界不含）
 *   - canSubmitCheckIn       : 组合守卫，客户端 UI + service 共用
 *
 * rating 语义：0 = "没学"（note 可选）；1..5 = 自评（note 必填，非空 —— "简述
 * 你学了什么"）。auto-0 兜底（T21 sync + Cron）为用户从未提交的 slot 写
 * rating=0 note=null；本模块只处理用户提交的打卡。
 *
 * `windowMs` 永远由 service 层显式传入（来自 @/config/app 的 CHECKIN_WINDOW_MS）；
 * dto 从不 import config，以保持纯且可隔离测试。
 */

export const MIN_RATING = 0;
export const MAX_RATING = 5;

// ─────────────────────────────────────────────────────────────────────────────
// Service 输入/输出类型
// ─────────────────────────────────────────────────────────────────────────────

export type ServiceInputSubmitCheckIn = {
  roomId: string;
  userId: string;
  slotStart: Date;
  slotEnd: Date;
  rating: number;
  note: string | null;
};

export type ServiceOutputSubmitCheckIn = {
  success: boolean;
  message: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// 纯校验 helper
// ─────────────────────────────────────────────────────────────────────────────

/** `rating` 是否是 [MIN_RATING, MAX_RATING] 内的整数？ */
export function isValidRating(rating: unknown): boolean {
  return (
    typeof rating === "number" &&
    Number.isInteger(rating) &&
    rating >= MIN_RATING &&
    rating <= MAX_RATING
  );
}

/** rating > 0 需要 note（用户声称学了 → 描述学了什么）。rating = 0 意为
 * "没学" → note 可选。 */
export function isNoteRequired(rating: number): boolean {
  return rating > MIN_RATING;
}

/** trim note；空/空白时返回 null，使 DB 存 NULL 而非 ""。 */
export function normalizeNote(note: string | null | undefined): string | null {
  if (note === null || note === undefined) return null;
  const trimmed = note.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** （trim 后的）note 是否满足"rating > 0 时必填"的规则？
 * rating = 0 时 note 永远视为"已填"（它是可选的）。 */
export function isNoteFilled(rating: number, note: string | null | undefined): boolean {
  if (!isNoteRequired(rating)) return true;
  return normalizeNote(note) !== null;
}

/** `slotEnd` 是否在半开打卡窗口 (now − window, now] 内？
 *
 * 服务端权威：service 用服务端的 `now` 调用它，永远不用客户端时钟（Metis#6
 * —— 永远不信客户端时钟）。下界是排他的，使恰好在 `window` 前结束的 slot 已经
 * 过期（镜像 sync-service-dto 里 findSlotEndingInWindow 的 `> lower` 检查）。 */
export function isWithinCheckInWindow(slotEnd: Date, now: Date, windowMs: number): boolean {
  const lower = now.getTime() - windowMs;
  const t = slotEnd.getTime();
  return t > lower && t <= now.getTime();
}

/** 组合的"能否提交此打卡？"守卫。返回 {ok, reason}。由 service 层（服务端
 * 权威 now）使用，并由客户端对话框镜像以提供即时提交前反馈。 */
export type CanSubmitReason = "rating" | "note" | "window";
export type CanSubmitResult = { ok: true } | { ok: false; reason: CanSubmitReason };

export function canSubmitCheckIn(opts: {
  rating: number;
  note: string | null;
  slotEnd: Date;
  now: Date;
  windowMs: number;
}): CanSubmitResult {
  if (!isValidRating(opts.rating)) return { ok: false, reason: "rating" };
  if (!isNoteFilled(opts.rating, opts.note)) return { ok: false, reason: "note" };
  if (!isWithinCheckInWindow(opts.slotEnd, opts.now, opts.windowMs)) {
    return { ok: false, reason: "window" };
  }
  return { ok: true };
}
