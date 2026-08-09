import { describe, it, expect } from "vitest";
import {
  computeSlotBoundaries,
  enumerateSlots,
  findSlotEndingInWindow,
  parseSchedule,
  type ScheduleSlot,
} from "./sync-service-dto";

// Helper：LOCAL 时间 Y-M-D H:M:S 的一个 Date（vitest 跑在宿主时区；被测函数
// 用 Date getHours/getMinutes，它们是本地的 —— 所以我们用
// new Date(Y, M-1, D, H, M, S, ms) 构造本地 Date，以获得可预测的"分钟偏移"
// 输入）。
function localDate(y: number, mo: number, d: number, h: number, mi: number, s = 0): Date {
  return new Date(y, mo - 1, d, h, mi, s, 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// parseSchedule
// ─────────────────────────────────────────────────────────────────────────────

describe("parseSchedule", () => {
  it("returns [] for non-array input", () => {
    expect(parseSchedule(null)).toEqual([]);
    expect(parseSchedule("nope")).toEqual([]);
    expect(parseSchedule({})).toEqual([]);
  });

  it("returns [] for empty array", () => {
    expect(parseSchedule([])).toEqual([]);
  });

  it("keeps well-formed entries and drops malformed ones", () => {
    const input = [
      { startMin: 0, endMin: 30 },
      { startMin: "x", endMin: 30 },
      { startMin: 60, endMin: 90 },
      null,
      { startMin: 120, endMin: 150 },
    ];
    expect(parseSchedule(input)).toEqual([
      { startMin: 0, endMin: 30 },
      { startMin: 60, endMin: 90 },
      { startMin: 120, endMin: 150 },
    ]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeSlotBoundaries
// ─────────────────────────────────────────────────────────────────────────────

describe("computeSlotBoundaries", () => {
  it("returns null for an empty schedule", () => {
    expect(computeSlotBoundaries([], new Date())).toBeNull();
  });

  it("returns the active 30-min slot when now is mid-slot", () => {
    // schedule 覆盖全天；now = 10:15 → slot 10:00–10:30。
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 15);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot).not.toBeNull();
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 10, 30));
  });

  it("aligns to :30 boundaries at the half-hour", () => {
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 45);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 10, 30));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 11, 0));
  });

  it("clamps the first sub-slot to the schedule's startMin", () => {
    // schedule 22:00–23:00；now = 22:11（过了 22:00 网格边界，进入 22:00–22:30
    // 子 slot 很深）。对齐 start = 22:00（= startMin），end = 22:30（无需钳制 ——
    // 在 endMin 23:00 内）。
    const schedule: ScheduleSlot[] = [{ startMin: 1320, endMin: 1380 }];
    const now = localDate(2025, 1, 15, 22, 11);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 22, 0));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 22, 30));
  });

  it("returns the most-recent past slot when now is past the schedule", () => {
    // schedule 09:00–10:00；now = 11:30 → 最近 slot 是 09:30–10:00。
    const schedule: ScheduleSlot[] = [{ startMin: 540, endMin: 600 }];
    const now = localDate(2025, 1, 15, 11, 30);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 9, 30));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 10, 0));
  });

  it("wraps to yesterday's last slot when now is before today's first slot", () => {
    // schedule 每日 20:00–22:00；now = 03:00 → 昨天最后一个 slot 21:30–22:00。
    const schedule: ScheduleSlot[] = [{ startMin: 1200, endMin: 1320 }];
    const now = localDate(2025, 1, 15, 3, 0);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 14, 21, 30));
    expect(slot!.end).toEqual(localDate(2025, 1, 14, 22, 0));
  });

  it("picks the active slot from multiple schedule entries", () => {
    const schedule: ScheduleSlot[] = [
      { startMin: 540, endMin: 600 }, // 09:00–10:00
      { startMin: 1200, endMin: 1320 }, // 20:00–22:00
    ];
    const now = localDate(2025, 1, 15, 21, 15);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 21, 0));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 21, 30));
  });

  it("respects a custom slotMinutes", () => {
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 20);
    // 60 分钟 slot：10:20 → floor(10:20/60)=10:00 → 10:00–11:00。
    const slot = computeSlotBoundaries(schedule, now, 60);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 11, 0));
  });

  it("treats slotEnd boundary (e.g. exactly 10:30) as the start of the next slot", () => {
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 30, 0);
    const slot = computeSlotBoundaries(schedule, now);
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 10, 30));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 11, 0));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// enumerateSlots
// ─────────────────────────────────────────────────────────────────────────────

describe("enumerateSlots", () => {
  it("returns [] for empty schedule", () => {
    expect(enumerateSlots([], 0, 86_400_000)).toEqual([]);
  });

  it("returns [] when toMs <= fromMs", () => {
    expect(enumerateSlots([{ startMin: 0, endMin: 1440 }], 1000, 1000)).toEqual([]);
    expect(enumerateSlots([{ startMin: 0, endMin: 1440 }], 2000, 1000)).toEqual([]);
  });

  it("enumerates 30-min slots within a 2-hour window", () => {
    // schedule 0..1440（全天）。From = 10:00, to = 12:00 → 4 个 slot。
    const dayBase = localDate(2025, 1, 15, 0, 0).getTime();
    const from = dayBase + 10 * 60 * 60_000;
    const to = dayBase + 12 * 60 * 60_000;
    const slots = enumerateSlots([{ startMin: 0, endMin: 1440 }], from, to);
    expect(slots).toHaveLength(4);
    expect(slots[0].start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(slots[0].end).toEqual(localDate(2025, 1, 15, 10, 30));
    expect(slots[3].start).toEqual(localDate(2025, 1, 15, 11, 30));
    expect(slots[3].end).toEqual(localDate(2025, 1, 15, 12, 0));
  });

  it("skips slots outside the schedule window", () => {
    // schedule 09:00–11:00。From = 08:00, to = 12:00。
    // 预期：只有 09:00–11:00 之间的 4 个子 slot。
    const dayBase = localDate(2025, 1, 15, 0, 0).getTime();
    const from = dayBase + 8 * 60 * 60_000;
    const to = dayBase + 12 * 60 * 60_000;
    const slots = enumerateSlots([{ startMin: 540, endMin: 660 }], from, to);
    expect(slots).toHaveLength(4);
    expect(slots[0].start).toEqual(localDate(2025, 1, 15, 9, 0));
    expect(slots[3].end).toEqual(localDate(2025, 1, 15, 11, 0));
  });

  it("respects slotMinutes", () => {
    const dayBase = localDate(2025, 1, 15, 0, 0).getTime();
    const from = dayBase + 10 * 60 * 60_000;
    const to = dayBase + 12 * 60 * 60_000;
    const slots = enumerateSlots([{ startMin: 0, endMin: 1440 }], from, to, 60);
    expect(slots).toHaveLength(2);
    expect(slots[0].start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(slots[0].end).toEqual(localDate(2025, 1, 15, 11, 0));
  });

  it("handles a window crossing midnight", () => {
    // schedule 23:00–24:00。From = 23:30 day1, to = 00:30 day2。
    // 预期：slot 23:30–00:00（钳制到 schedule 结束 24:00=00:00 d2）。
    const day1 = localDate(2025, 1, 15, 0, 0).getTime();
    const day2 = localDate(2025, 1, 16, 0, 0).getTime();
    const from = day1 + 23 * 60 * 60_000 + 30 * 60_000; // 23:30 d1
    const to = day2 + 30 * 60_000; // 00:30 d2
    const slots = enumerateSlots([{ startMin: 1380, endMin: 1440 }], from, to);
    // 23:30 开始的子 slot，end 为 24:00=00:00 d2，<= to（00:30）。
    expect(slots).toHaveLength(1);
    expect(slots[0].start).toEqual(localDate(2025, 1, 15, 23, 30));
    expect(slots[0].end).toEqual(localDate(2025, 1, 16, 0, 0));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// findSlotEndingInWindow（checkInDue 候选）
// ─────────────────────────────────────────────────────────────────────────────

describe("findSlotEndingInWindow", () => {
  const CHECKIN_WINDOW_MS = 180_000; // 3 分钟

  it("returns null for an empty schedule", () => {
    expect(findSlotEndingInWindow([], new Date(), CHECKIN_WINDOW_MS)).toBeNull();
  });

  it("returns the slot that ended within the grace window", () => {
    // schedule 全天；now = 10:32。slot 10:00–10:30 结束于 10:30 = 2 分钟前
    // → 在 (10:29, 10:32] 内。
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 32);
    const slot = findSlotEndingInWindow(schedule, now, CHECKIN_WINDOW_MS);
    expect(slot).not.toBeNull();
    expect(slot!.start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(slot!.end).toEqual(localDate(2025, 1, 15, 10, 30));
  });

  it("returns null when the most-recent slot ended too long ago (outside grace)", () => {
    // now = 10:35；slot 10:00–10:30 结束于 10:30 = 5 分钟前 → 在窗口外。
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 35);
    expect(findSlotEndingInWindow(schedule, now, CHECKIN_WINDOW_MS)).toBeNull();
  });

  it("returns null when now is mid-slot (no slot has ended within the window)", () => {
    // now = 10:15（在 slot 10:00–10:30 内）。无 slot 结束于 (10:12, 10:15]。
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 15);
    expect(findSlotEndingInWindow(schedule, now, CHECKIN_WINDOW_MS)).toBeNull();
  });

  it("returns null when now is in a schedule gap and the last slot ended > grace ago", () => {
    // schedule 09:00–09:30；now = 10:00（间隙）。上一个 slot 结束于 09:30 = 30 分钟前。
    const schedule: ScheduleSlot[] = [{ startMin: 540, endMin: 570 }];
    const now = localDate(2025, 1, 15, 10, 0);
    expect(findSlotEndingInWindow(schedule, now, CHECKIN_WINDOW_MS)).toBeNull();
  });

  it("captures a slot ending exactly at the lower bound (exclusive lower, inclusive upper)", () => {
    // now = 10:33；CHECKIN_WINDOW=3min → 窗口 (10:30, 10:33]。
    // slot 10:00–10:30 结束于 10:30（被严格 > 排除）。slot 10:30–11:00
    // 结束于 11:00 > 10:33（排除）。所以 null。
    const schedule: ScheduleSlot[] = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 33);
    expect(findSlotEndingInWindow(schedule, now, CHECKIN_WINDOW_MS)).toBeNull();
  });
});
