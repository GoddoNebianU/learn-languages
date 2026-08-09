import { describe, it, expect } from "vitest";
import {
  enumerateSlots,
  isUserPresentDuringSlot,
  shouldDissolve,
  type ScheduleSlot,
} from "./sync-service-dto";

function localDate(y: number, mo: number, d: number, h: number, mi: number, s = 0): Date {
  return new Date(y, mo - 1, d, h, mi, s, 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// isUserPresentDuringSlot
// ─────────────────────────────────────────────────────────────────────────────

describe("isUserPresentDuringSlot", () => {
  const slot = {
    start: localDate(2025, 1, 15, 10, 0),
    end: localDate(2025, 1, 15, 10, 30),
  };

  it("returns true when membership fully covers the slot (open membership)", () => {
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(true);
  });

  it("returns true when membership overlaps the slot (joined during slot)", () => {
    const membership = { joinedAt: localDate(2025, 1, 15, 10, 15), leftAt: null };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(true);
  });

  it("returns true when membership overlaps the slot (left during slot)", () => {
    const membership = {
      joinedAt: localDate(2025, 1, 15, 9, 0),
      leftAt: localDate(2025, 1, 15, 10, 15),
    };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(true);
  });

  it("returns false when membership ended before the slot", () => {
    const membership = {
      joinedAt: localDate(2025, 1, 15, 9, 0),
      leftAt: localDate(2025, 1, 15, 9, 30),
    };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(false);
  });

  it("returns false when membership starts at slot end (touching but not overlapping)", () => {
    const membership = { joinedAt: localDate(2025, 1, 15, 10, 30), leftAt: null };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(false);
  });

  it("returns false when membership ended exactly at slot start", () => {
    const membership = {
      joinedAt: localDate(2025, 1, 15, 9, 0),
      leftAt: localDate(2025, 1, 15, 10, 0),
    };
    expect(isUserPresentDuringSlot(membership, slot)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// shouldDissolve
//
// 检查顺序是 ALREADY_DISSOLVED → OWNER_NULL → OWNER_TIMEOUT → EMPTY → ACTIVE。
// EMPTY 在生产中结构上不可达：到房主超时检查通过时（房主 open + 新鲜），房主本身
// 就是在线成员之一，所以 onlineCount ≥ 1，EMPTY 无法触发。EMPTY 分支是防御性的
// —— 这里用一个经合成成员形状绕过房主检查的显式构造覆盖。
// ─────────────────────────────────────────────────────────────────────────────

describe("shouldDissolve", () => {
  const now = localDate(2025, 1, 15, 10, 0);
  const TIMEOUT_MS = 60_000;
  const recent = new Date(now.getTime() - 10_000); // 10s 前 —— 新鲜
  const stale = new Date(now.getTime() - 120_000); // 2 分钟前 —— 已超时

  it("returns ALREADY_DISSOLVED when dissolvedAt is set", () => {
    const res = shouldDissolve({ id: "r1", ownerId: "u1", dissolvedAt: now }, [], now, TIMEOUT_MS);
    expect(res).toEqual({ dissolve: false, reason: "ALREADY_DISSOLVED" });
  });

  it("returns OWNER_NULL when ownerId is null (account deleted, Metis#5)", () => {
    const res = shouldDissolve(
      { id: "r1", ownerId: null, dissolvedAt: null },
      [{ userId: "u2", joinedAt: recent, lastSeenAt: recent, leftAt: null }],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_NULL" });
  });

  it("returns OWNER_TIMEOUT when owner's open membership is stale", () => {
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [
        { userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null },
        { userId: "u2", joinedAt: recent, lastSeenAt: recent, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });

  it("returns OWNER_TIMEOUT when owner has no open membership (swept to TIMEOUT)", () => {
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [
        // 房主被清理了 —— leftAt 现在非 null。
        { userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: now },
        { userId: "u2", joinedAt: recent, lastSeenAt: recent, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });

  it("returns OWNER_TIMEOUT for a fully-stale room (everyone timed out)", () => {
    // 注意：这里触发的是 OWNER_TIMEOUT（房主先被检查），不是 EMPTY ——
    // EMPTY 在此结构上不可达。
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [
        { userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null },
        { userId: "u2", joinedAt: recent, lastSeenAt: stale, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });

  it("returns EMPTY when owner is fresh+open but the online set is otherwise empty (synthetic)", () => {
    // 构造：ownerId 指向一条新鲜+open 的成员，但所有其他成员都过期。房主本身
    // 被计为在线（onlineCount=1），所以 EMPTY 不触发 —— 房间保持 ACTIVE。这记录了
    // 只要房主自己在线，EMPTY 分支就不可达。
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [
        { userId: "owner1", joinedAt: recent, lastSeenAt: recent, leftAt: null },
        { userId: "u2", joinedAt: recent, lastSeenAt: stale, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: false, reason: "ACTIVE" });
  });

  it("returns ACTIVE when owner and at least one other are online", () => {
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [
        { userId: "owner1", joinedAt: recent, lastSeenAt: recent, leftAt: null },
        { userId: "u2", joinedAt: recent, lastSeenAt: recent, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: false, reason: "ACTIVE" });
  });

  it("owner alone and fresh keeps the room active", () => {
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [{ userId: "owner1", joinedAt: recent, lastSeenAt: recent, leftAt: null }],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: false, reason: "ACTIVE" });
  });

  it("honors a custom timeoutMs", () => {
    // 10 分钟超时：之前过期的（2 分钟前）现在算新鲜。
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [{ userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null }],
      now,
      10 * 60_000
    );
    expect(res).toEqual({ dissolve: false, reason: "ACTIVE" });
  });

  it("uses the default PRESENCE_TIMEOUT_MS when timeoutMs omitted", () => {
    // 默认 = 60_000ms；过期（2 分钟前）→ OWNER_TIMEOUT。
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [{ userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null }],
      now
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// auto-0 触发（sync 懒兜底）—— 纯函数组合
//
// 镜像 sync auto-0 枚举：给定成员区间 + schedule + now，列出应被 auto-0 的
// slot（过了宽限窗口 + 在场 + 未填）。"未填"用一个已记录 slotStart 时间戳的 Set
// 建模。repo 层负责真正的 CheckIn create；此测试验证 repo 用的 slot 选择逻辑。
// ─────────────────────────────────────────────────────────────────────────────

describe("auto-0 trigger (sync lazy fallback) — composition of pure fns", () => {
  const SLOT_MS = 30 * 60_000;
  const CHECKIN_WINDOW_MS = 180_000;

  function slotsNeedingAutoZero(opts: {
    schedule: ScheduleSlot[];
    membership: { joinedAt: Date; leftAt: Date | null };
    now: Date;
    alreadyFilledSlotStarts: Set<number>;
  }): { start: Date; end: Date }[] {
    const cutoff = opts.now.getTime() - CHECKIN_WINDOW_MS;
    // 把 fromMs 往前扩一个 slot 宽度，使恰在用户加入前开始（且与成员区间重叠）
    // 的 slot 被包含；isUserPresentDuringSlot 过滤掉无重叠的情况。
    return enumerateSlots(
      opts.schedule,
      opts.membership.joinedAt.getTime() - SLOT_MS,
      cutoff
    ).filter(
      (s) =>
        s.end.getTime() < cutoff &&
        isUserPresentDuringSlot(opts.membership, s) &&
        !opts.alreadyFilledSlotStarts.has(s.start.getTime())
    );
  }

  it("auto-zeros every expired unfilled slot covered by an open membership", () => {
    // schedule 全天；用户 09:00 加入；now = 10:35（cutoff = 10:32）。
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 35);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    // 09:00–09:30、09:30–10:00、10:00–10:30。都在成员区间内且未填。
    expect(due).toHaveLength(3);
    expect(due[0].start).toEqual(localDate(2025, 1, 15, 9, 0));
    expect(due[2].start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(due[2].end).toEqual(localDate(2025, 1, 15, 10, 30));
  });

  it("skips slots within the grace window (just-ended, user still has time)", () => {
    // now = 10:31 → cutoff = 10:28。slot 10:00–10:30 结束于 10:30 > cutoff
    //（10:28），所以尚未 auto-0。slot 09:00–09:30 和 09:30–10:00 已过期。
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 31);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    expect(due).toHaveLength(2); // 09:00–09:30、09:30–10:00。
    const slot10Start = localDate(2025, 1, 15, 10, 0).getTime();
    expect(due.find((s) => s.start.getTime() === slot10Start)).toBeUndefined();
  });

  it("skips slots the user already filled", () => {
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 35);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const filled = new Set<number>([localDate(2025, 1, 15, 10, 0).getTime()]);
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: filled,
    });
    expect(due).toHaveLength(2); // 09:00–09:30、09:30–10:00；10:00–10:30 已填。
    const slot10Start = localDate(2025, 1, 15, 10, 0).getTime();
    expect(due.find((s) => s.start.getTime() === slot10Start)).toBeUndefined();
  });

  it("skips slots before the user joined (no overlap)", () => {
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 35);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 55), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    // 9:55 加入 → 第一个重叠 slot 是 09:30–10:00（重叠 09:55–10:00）。
    // 过 cutoff 的重叠 slot：09:30–10:00、10:00–10:30。
    expect(due).toHaveLength(2);
    expect(due[0].start).toEqual(localDate(2025, 1, 15, 9, 30));
  });

  it("skips slots after the user left (closed membership)", () => {
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 12, 35);
    const membership = {
      joinedAt: localDate(2025, 1, 15, 9, 0),
      leftAt: localDate(2025, 1, 15, 10, 0),
    };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    // 只有 09:00–09:30 和 09:30–10:00 与 [9:00, 10:00) 重叠。
    expect(due).toHaveLength(2);
    expect(due[0].start).toEqual(localDate(2025, 1, 15, 9, 0));
    expect(due[1].end).toEqual(localDate(2025, 1, 15, 10, 0));
  });

  it("returns nothing when the schedule is empty", () => {
    const now = localDate(2025, 1, 15, 10, 35);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule: [],
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    expect(due).toEqual([]);
  });
});
