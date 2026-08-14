/**
 * sync 模块的 service 层 DTO + 纯的无副作用领域函数。镜像 room 模块纪律：每个
 * 可测规则在这里，只 import 纯常量（仅 `@/config/app`），可由 vitest 在无
 * DATABASE_URL/BETTER_AUTH_SECRET 下单测（见 AGENTS.md「架构不变量 · 测试纪律」
 * ——测试下的纯函数必须对 env/db/auth 零传递依赖）。
 *
 * 这些函数编码了 syncRoom（每调用者 ~3s 轮询）和 Cron sweep（每分钟全局）共享
 * 的实时语义：
 *   - computeSlotBoundaries : "现在"在哪个 slot 内（或最近一个）
 *   - enumerateSlots        : [from, to] 内每个 30 分钟 slot
 *   - isUserPresentDuringSlot : 重叠测试（slot 期间是否在场）
 *   - shouldDissolve        : ownerId 为 null / 房主过期 / 0 在线 → true
 *
 * schedule 形状：Room.schedule 是 JSON `[{ startMin, endMin }]` —— 以分钟偏移
 *（0..1440）表示的每日窗口，对齐到 :00/:30（写入时由
 * room-service-dto.validateSchedule 校验）。打卡 slot 是这些 schedule slot 的
 * 30 分钟子窗口。
 */
import { PRESENCE_TIMEOUT_MS, SLOT_MINUTES } from "@/config/app";
import type {
  RepoMembershipInterval,
  RepoMembershipSnapshot,
  RepoRoomForDissolve,
} from "./sync-repository-dto";

// ─────────────────────────────────────────────────────────────────────────────
// slot 推导（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

export type ScheduleSlot = { startMin: number; endMin: number };

/** 一个 30 分钟打卡 slot 的具体日期时间边界。 */
export type SlotBoundary = {
  start: Date;
  end: Date;
};

const MS_PER_DAY = 86_400_000;
const MS_PER_MIN = 60_000;
/** JS Date 上界 —— 用作未关闭成员的开区间上界。 */
const MAX_MS = 8_640_000_000_000_000;

/** 把存储态 schedule（unknown Json）强转为类型化数组，丢弃任何畸形条目而非
 * 抛错 —— cron 不能因一行坏数据而中止。（写入时的校验，
 * room-service-dto.validateSchedule，是严格守卫；这是防御性的读取时解析。） */
export function parseSchedule(input: unknown): ScheduleSlot[] {
  if (!Array.isArray(input)) return [];
  return input.filter(
    (s): s is ScheduleSlot =>
      typeof s === "object" &&
      s !== null &&
      typeof (s as ScheduleSlot).startMin === "number" &&
      typeof (s as ScheduleSlot).endMin === "number"
  );
}

/** 为 `dayBase` 同一个本地日内的 `minuteOfDay` 构造一个 Date。给定 JS Date
 * 语义下是纯函数（修改一个新 Date，返回它）。 */
function minuteOfDayToDate(dayBase: Date, minuteOfDay: number): Date {
  const d = new Date(dayBase);
  d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  return d;
}

/**
 * 若 `now` 落在某个 schedule 窗口内，返回"当前" 30 分钟 slot；否则返回最近结束
 * 的 30 分钟 slot（即打卡现在到期或已过期的那个 slot）。仅当 schedule 为空时
 * 返回 null。
 *
 * 子 slot 对齐：30 分钟边界被钳制到 schedule slot 自己的 [startMin, endMin]
 * 窗口（所以一个 22:00–22:15 的 schedule，虽被 validateSchedule 判为非法，
 * 仍产出一个 22:00–22:15 slot，而不会越过 endMin）。
 *
 * 跨昨日：若 `now` 在当天第一个 schedule slot 之前（如 now=03:00，
 * schedule=[{1200,1320}]），最近的 slot 是昨天的最后一个 slot —— 我们从日基准
 * 减去一天。
 */
export function computeSlotBoundaries(
  schedule: ScheduleSlot[],
  now: Date,
  slotMinutes: number = SLOT_MINUTES
): SlotBoundary | null {
  if (schedule.length === 0) return null;
  const sorted = [...schedule].sort((a, b) => a.startMin - b.startMin);
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();

  const dayBase = new Date(now);
  dayBase.setHours(0, 0, 0, 0);

  // 包含 minuteOfDay 的活跃 schedule slot。
  const active = sorted.find((s) => s.startMin <= minuteOfDay && minuteOfDay < s.endMin);
  if (active) {
    const alignedStartMin = Math.max(
      Math.floor(minuteOfDay / slotMinutes) * slotMinutes,
      active.startMin
    );
    const alignedEndMin = Math.min(alignedStartMin + slotMinutes, active.endMin);
    return {
      start: minuteOfDayToDate(dayBase, alignedStartMin),
      end: minuteOfDayToDate(dayBase, alignedEndMin),
    };
  }

  // 今天最近结束的 schedule slot。
  const pastToday = sorted.filter((s) => s.endMin <= minuteOfDay);
  if (pastToday.length > 0) {
    const recent = pastToday[pastToday.length - 1];
    const endMin = recent.endMin;
    const startMin = Math.max(recent.startMin, endMin - slotMinutes);
    return { start: minuteOfDayToDate(dayBase, startMin), end: minuteOfDayToDate(dayBase, endMin) };
  }

  // 今天无过去的 slot → 回到昨天的最后一个 schedule slot。
  const last = sorted[sorted.length - 1];
  const yesterdayBase = new Date(dayBase);
  yesterdayBase.setDate(yesterdayBase.getDate() - 1);
  const endMin = last.endMin;
  const startMin = Math.max(last.startMin, endMin - slotMinutes);
  return {
    start: minuteOfDayToDate(yesterdayBase, startMin),
    end: minuteOfDayToDate(yesterdayBase, endMin),
  };
}

/**
 * 枚举每个 [start, end] ⊂ [fromMs, toMs] 的 30 分钟打卡 slot。
 *
 * 使用方：
 *   - sync auto-0：`fromMs = membership.joinedAt − slotMs`，
 *     `toMs = now − CHECKIN_WINDOW_MS`（往前减一个 slot 宽度，使恰在用户加入前
 *     开始但与成员区间重叠的 slot 被包含；调用者再用 `isUserPresentDuringSlot`
 *     过滤）
 *   - cron auto-0：同样形状，遍历每个成员区间
 *
 * 日边界是本地午夜（Date setHours(0,0,0,0)），不是 UTC 午夜 —— schedule 的
 * `startMin`/`endMin` 是本地分钟偏移，所以对齐到 UTC 午夜会按宿主时区偏移移动
 * 窗口。最坏情况（24h × 48 slot/天）≈ 48 个 slot。
 */
export function enumerateSlots(
  schedule: ScheduleSlot[],
  fromMs: number,
  toMs: number,
  slotMinutes: number = SLOT_MINUTES
): SlotBoundary[] {
  if (
    schedule.length === 0 ||
    !Number.isFinite(fromMs) ||
    !Number.isFinite(toMs) ||
    toMs <= fromMs
  ) {
    return [];
  }
  const sorted = [...schedule].sort((a, b) => a.startMin - b.startMin);
  const slotMs = slotMinutes * MS_PER_MIN;
  const out: SlotBoundary[] = [];

  // 迭代本地午夜（不是 UTC 午夜 —— 见上文文档）。
  const startDay = new Date(fromMs);
  startDay.setHours(0, 0, 0, 0);
  let dayBase = startDay.getTime();
  // 安全封顶：永不迭代越过 toMs + 1 天。
  const hardStop = toMs + MS_PER_DAY;
  while (dayBase < hardStop) {
    for (const slot of sorted) {
      const windowStart = dayBase + slot.startMin * MS_PER_MIN;
      const windowEnd = dayBase + slot.endMin * MS_PER_MIN;
      // 此 schedule 窗口内的 30 分钟子 slot，钳制到 [windowStart, windowEnd]。
      for (let s = windowStart; s + slotMs <= windowEnd; s += slotMs) {
        const e = s + slotMs;
        if (s >= fromMs && e <= toMs) {
          out.push({ start: new Date(s), end: new Date(e) });
        }
      }
    }
    // 推进到下一个本地午夜（处理 DST：23/25 小时天仍按一个本地日历日迭代）。
    const next = new Date(dayBase);
    next.setDate(next.getDate() + 1);
    next.setHours(0, 0, 0, 0);
    const nextMs = next.getTime();
    if (nextMs <= dayBase) break; // 安全：时钟倒拨
    dayBase = nextMs;
  }
  return out;
}

/**
 * 找出 `end` 落在 `(now − checkInWindowMs, now]` 内的 slot —— 即刚结束、打卡现在
 * 到期的 slot（调用者的打卡对话框应出现）。无 schedule slot 在该窗口内结束时
 * 返回 null。
 *
 * 由 sync action 用来填充 `checkInDue`。调用者再用 `isUserPresentDuringSlot`
 * + 无 CheckIn 行来过滤（"在场"和"未填"检查是有状态的，留在 service 层；本函数
 * 是纯的"哪个 slot 刚结束？"那一半）。
 */
export function findSlotEndingInWindow(
  schedule: ScheduleSlot[],
  now: Date,
  checkInWindowMs: number,
  slotMinutes: number = SLOT_MINUTES
): SlotBoundary | null {
  if (schedule.length === 0) return null;
  const slotMs = slotMinutes * MS_PER_MIN;
  const fromMs = now.getTime() - checkInWindowMs - slotMs;
  const toMs = now.getTime();
  const slots = enumerateSlots(schedule, fromMs, toMs, slotMinutes);
  const lower = now.getTime() - checkInWindowMs;
  for (const slot of slots) {
    if (slot.end.getTime() > lower && slot.end.getTime() <= toMs) {
      return slot;
    }
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// presence 重叠测试（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 成员区间是否与 slot 区间重叠？
 *
 * 标准半开区间重叠：[joinedAt, leftAt) ∩ [slotStart, slotEnd) ≠ ∅。
 * null `leftAt` 意为"仍在房间" —— 把上界当 +∞。
 *
 * 用于：
 *   - checkInDue：调用者在当前/最近 slot 在场 → 合格
 *   - auto-0：调用者在过期 slot 在场 → 若不提交则必须 auto-0（sync auto-0 兜底，
 *     Metis#6）
 *
 * 注意这是"任意重叠"，不是"完全覆盖" —— 在 30 分钟 slot 里只加入 1 分钟也算
 * 在场。3 分钟的 CHECKIN_WINDOW_MS 在 slot 结束处给了宽限缓冲，使短暂在场的
 * 用户仍能拿到打卡提示并避开 auto-0。
 */
export function isUserPresentDuringSlot(
  membership: RepoMembershipInterval,
  slot: SlotBoundary
): boolean {
  const memberEnd = membership.leftAt ? membership.leftAt.getTime() : MAX_MS;
  return membership.joinedAt.getTime() < slot.end.getTime() && memberEnd > slot.start.getTime();
}

// ─────────────────────────────────────────────────────────────────────────────
// 解散决策（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

export type DissolveDecision = { dissolve: boolean; reason: DissolveReason };
export type DissolveReason =
  "ALREADY_DISSOLVED" | "OWNER_NULL" | "OWNER_TIMEOUT" | "EMPTY" | "ACTIVE";

/**
 * 房间是否应解散？三个条件（任一 → 解散）：
 *
 *   1. `room.ownerId === null` —— 房主的 User 账号被删（Room.ownerId FK 上
 *      SetNull）。房间无主，不应再接受新 presence（Metis#5 —— 房主删除 → 下次
 *      sweep 解散这个孤儿活跃房间）。
 *
 *   2. 房主的成员已没或过期 —— `lastSeenAt < now − timeoutMs` 或房主无 OPEN
 *      成员（经 TIMEOUT 清理或 LEFT 关闭）。这是"房主超时"（懒清理刚把他们标
 *      为 TIMEOUT，所以我们读到的是无 open 成员）。
 *
 *   3. 零在线成员 —— 无 `leftAt === null` 且 `lastSeenAt ≥ now − timeoutMs`
 *      的成员。
 *
 * `memberships` 必须是清理后的快照（过期行已标 TIMEOUT）。房间已软删时返回
 * `ALREADY_DISSOLVED`（dissolve:false），使调用者可 no-op。
 */
export function shouldDissolve(
  room: RepoRoomForDissolve,
  memberships: RepoMembershipSnapshot[],
  now: Date,
  timeoutMs: number = PRESENCE_TIMEOUT_MS
): DissolveDecision {
  if (room.dissolvedAt !== null) {
    return { dissolve: false, reason: "ALREADY_DISSOLVED" };
  }

  // (1) 房主账号被删（宿主侧 User 删除级联 SetNull）。
  if (room.ownerId === null) {
    return { dissolve: true, reason: "OWNER_NULL" };
  }

  const cutoffMs = now.getTime() - timeoutMs;

  // (2) 房主超时 —— 房主无 open 成员，或其 open 成员的 lastSeenAt 已过期。
  const ownerOpen = memberships.find((m) => m.userId === room.ownerId && m.leftAt === null);
  if (!ownerOpen || ownerOpen.lastSeenAt.getTime() < cutoffMs) {
    return { dissolve: true, reason: "OWNER_TIMEOUT" };
  }

  // (3) 零在线成员。
  const onlineCount = memberships.filter(
    (m) => m.leftAt === null && m.lastSeenAt.getTime() >= cutoffMs
  ).length;
  if (onlineCount === 0) {
    return { dissolve: true, reason: "EMPTY" };
  }

  return { dissolve: false, reason: "ACTIVE" };
}
