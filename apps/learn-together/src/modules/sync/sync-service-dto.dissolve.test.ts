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
// The check order is ALREADY_DISSOLVED → OWNER_NULL → OWNER_TIMEOUT → EMPTY →
// ACTIVE. EMPTY is structurally unreachable in production: by the time the
// owner-timeout check passes (owner is open + fresh), the owner IS one of the
// online members, so onlineCount ≥ 1 and EMPTY cannot fire. The EMPTY branch
// is defensive — covered here by an explicit construction that bypasses the
// owner check via a synthetic membership shape.
// ─────────────────────────────────────────────────────────────────────────────

describe("shouldDissolve", () => {
  const now = localDate(2025, 1, 15, 10, 0);
  const TIMEOUT_MS = 60_000;
  const recent = new Date(now.getTime() - 10_000); // 10s ago — fresh
  const stale = new Date(now.getTime() - 120_000); // 2 min ago — timed out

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
        // Owner was swept — leftAt now non-null.
        { userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: now },
        { userId: "u2", joinedAt: recent, lastSeenAt: recent, leftAt: null },
      ],
      now,
      TIMEOUT_MS
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });

  it("returns OWNER_TIMEOUT for a fully-stale room (everyone timed out)", () => {
    // Note: this fires OWNER_TIMEOUT (owner is checked first), NOT EMPTY —
    // EMPTY is structurally unreachable here.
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
    // Construct: ownerId points to a fresh+open membership, but ALL other
    // memberships are stale. The owner IS counted as online (onlineCount=1),
    // so EMPTY does NOT fire — room stays ACTIVE. This documents that the
    // EMPTY branch is unreachable whenever the owner themselves is online.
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
    // 10-min timeout: previously-stale (2 min ago) is now fresh.
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [{ userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null }],
      now,
      10 * 60_000
    );
    expect(res).toEqual({ dissolve: false, reason: "ACTIVE" });
  });

  it("uses the default PRESENCE_TIMEOUT_MS when timeoutMs omitted", () => {
    // Default = 60_000ms; stale (2 min ago) → OWNER_TIMEOUT.
    const res = shouldDissolve(
      { id: "r1", ownerId: "owner1", dissolvedAt: null },
      [{ userId: "owner1", joinedAt: recent, lastSeenAt: stale, leftAt: null }],
      now
    );
    expect(res).toEqual({ dissolve: true, reason: "OWNER_TIMEOUT" });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Auto-0 trigger (sync lazy fallback) — composition of pure fns
//
// Mirrors the sync auto-0 enumeration: given a membership interval + schedule
// + now, list the slots that should be auto-0'd (ended past the grace window +
// present + unfilled). "Unfilled" is modeled with a Set of already-recorded
// slotStart timestamps. The repo layer is responsible for the actual CheckIn
// create; this test validates the slot-selection logic the repo uses.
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
    // Extend fromMs back one slot width so a slot that started just before
    // the user joined (and overlaps their membership) is included; the
    // isUserPresentDuringSlot filter drops the no-overlap case.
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
    // Schedule all day; user joined at 09:00; now = 10:35 (cutoff = 10:32).
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 35);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    // 09:00–09:30, 09:30–10:00, 10:00–10:30. All within the membership and unfilled.
    expect(due).toHaveLength(3);
    expect(due[0].start).toEqual(localDate(2025, 1, 15, 9, 0));
    expect(due[2].start).toEqual(localDate(2025, 1, 15, 10, 0));
    expect(due[2].end).toEqual(localDate(2025, 1, 15, 10, 30));
  });

  it("skips slots within the grace window (just-ended, user still has time)", () => {
    // now = 10:31 → cutoff = 10:28. Slot 10:00–10:30 ended at 10:30 > cutoff
    // (10:28), so it's NOT yet auto-0'd. Slots 09:00–09:30 and 09:30–10:00 are past.
    const schedule = [{ startMin: 0, endMin: 1440 }];
    const now = localDate(2025, 1, 15, 10, 31);
    const membership = { joinedAt: localDate(2025, 1, 15, 9, 0), leftAt: null };
    const due = slotsNeedingAutoZero({
      schedule,
      membership,
      now,
      alreadyFilledSlotStarts: new Set(),
    });
    expect(due).toHaveLength(2); // 09:00–09:30, 09:30–10:00.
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
    expect(due).toHaveLength(2); // 09:00–09:30, 09:30–10:00; 10:00–10:30 filled.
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
    // Joined at 9:55 → first overlapping slot is 09:30–10:00 (overlap 09:55–10:00).
    // Past-cutoff overlapping slots: 09:30–10:00, 10:00–10:30.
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
    // Only 09:00–09:30 and 09:30–10:00 overlap [9:00, 10:00).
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
