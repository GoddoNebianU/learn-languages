/**
 * Service-layer DTOs + PURE side-effect-free domain functions for the sync
 * module. Mirrors the room-module discipline: every testable rule lives here,
 * imports nothing but pure constants (`@/config/app` only), and can be unit-
 * tested by vitest without DATABASE_URL/BETTER_AUTH_SECRET (see learnings.md
 * T19 #2 — pure fns under test must have ZERO transitive env/db/auth imports).
 *
 * These functions encode the realtime semantics shared by syncRoom (per-caller
 * ~3s poll) and the Cron sweep (per-minute global):
 *   - computeSlotBoundaries : what slot is "now" in (or the most recent one)
 *   - enumerateSlots        : every 30-min slot within [from, to]
 *   - isUserPresentDuringSlot : overlap test (present during slot?)
 *   - shouldDissolve        : ownerId null / owner stale / 0 online → true
 *
 * Schedule shape: Room.schedule is JSON `[{ startMin, endMin }]` — daily
 * windows in minute-of-day offsets (0..1440), aligned to :00/:30 (validated by
 * room-service-dto.validateSchedule at write time). Check-in slots are the
 * 30-minute sub-windows of these schedule slots.
 */
import { PRESENCE_TIMEOUT_MS, SLOT_MINUTES } from "@/config/app";
import type {
  RepoMembershipInterval,
  RepoMembershipSnapshot,
  RepoRoomForDissolve,
} from "./sync-repository-dto";

// ─────────────────────────────────────────────────────────────────────────────
// Slot derivation (pure)
// ─────────────────────────────────────────────────────────────────────────────

export type ScheduleSlot = { startMin: number; endMin: number };

/** Concrete datetime bounds of one 30-min check-in slot. */
export type SlotBoundary = {
  start: Date;
  end: Date;
};

const MS_PER_DAY = 86_400_000;
const MS_PER_MIN = 60_000;
/** JS Date max — used as the open-ended upper bound for an unclosed membership. */
const MAX_MS = 8_640_000_000_000_000;

/** Coerce a schedule-as-stored (unknown Json) into a typed array, dropping any
 * malformed entry rather than throwing — the cron must not abort on one bad
 * row. (Validation at write time, room-service-dto.validateSchedule, is the
 * strict guard; this is the defensive read-time parse.) */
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

/** Build a Date for `minuteOfDay` on the same local day as `dayBase`. Pure
 * given JS Date semantics (mutates a fresh Date, returns it). */
function minuteOfDayToDate(dayBase: Date, minuteOfDay: number): Date {
  const d = new Date(dayBase);
  d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  return d;
}

/**
 * The "current" 30-min slot if `now` falls inside a schedule window; otherwise
 * the most-recently-ended 30-min slot (the slot whose check-in is now due or
 * past due). Returns null only when the schedule is empty.
 *
 * Sub-slot alignment: 30-min boundaries clamped to the schedule slot's own
 * [startMin, endMin] window (so a 22:00–22:15 schedule, though invalid by
 * validateSchedule, still yields a single 22:00–22:15 slot rather than
 * reaching past endMin).
 *
 * Yesterday wrap: if `now` is before the first schedule slot of the day
 * (e.g. now=03:00, schedule=[{1200,1320}]), the most-recent slot is
 * yesterday's last slot — we subtract one day from the day base.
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

  // Active schedule slot containing minuteOfDay.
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

  // Most-recently-ended schedule slot of today.
  const pastToday = sorted.filter((s) => s.endMin <= minuteOfDay);
  if (pastToday.length > 0) {
    const recent = pastToday[pastToday.length - 1];
    const endMin = recent.endMin;
    const startMin = Math.max(recent.startMin, endMin - slotMinutes);
    return { start: minuteOfDayToDate(dayBase, startMin), end: minuteOfDayToDate(dayBase, endMin) };
  }

  // No past slot today → wrap to yesterday's last schedule slot.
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
 * Enumerate every 30-min check-in slot whose [start, end] ⊂ [fromMs, toMs].
 *
 * Used by:
 *   - sync auto-0: `fromMs = membership.joinedAt − slotMs`, `toMs = now − CHECKIN_WINDOW_MS`
 *     (subtract one slot width so the slot that started just before the user
 *     joined but overlaps their membership is included; the caller then
 *     filters by `isUserPresentDuringSlot`)
 *   - cron auto-0: same shape, over each membership interval
 *
 * Day boundaries are LOCAL midnights (Date setHours(0,0,0,0)), NOT UTC
 * midnights — schedule `startMin`/`endMin` are LOCAL minute-of-day offsets, so
 * aligning to UTC midnight would shift windows by the host TZ offset. Worst
 * case (24h × 48 slots/day) ≈ 48 slots.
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

  // Iterate LOCAL midnights (not UTC midnights — see doc above).
  const startDay = new Date(fromMs);
  startDay.setHours(0, 0, 0, 0);
  let dayBase = startDay.getTime();
  // Safety cap: never iterate past toMs + 1 day.
  const hardStop = toMs + MS_PER_DAY;
  while (dayBase < hardStop) {
    for (const slot of sorted) {
      const windowStart = dayBase + slot.startMin * MS_PER_MIN;
      const windowEnd = dayBase + slot.endMin * MS_PER_MIN;
      // 30-min sub-slots within this schedule window, clamped to [windowStart, windowEnd].
      for (let s = windowStart; s + slotMs <= windowEnd; s += slotMs) {
        const e = s + slotMs;
        if (s >= fromMs && e <= toMs) {
          out.push({ start: new Date(s), end: new Date(e) });
        }
      }
    }
    // Advance to next LOCAL midnight (handles DST: 23/25-hour days still
    // iterate one local calendar day at a time).
    const next = new Date(dayBase);
    next.setDate(next.getDate() + 1);
    next.setHours(0, 0, 0, 0);
    const nextMs = next.getTime();
    if (nextMs <= dayBase) break; // safety: clock warped backwards
    dayBase = nextMs;
  }
  return out;
}

/**
 * Find the slot whose `end` is in `(now − checkInWindowMs, now]` — the slot
 * that just ended and whose check-in is now due (caller's check-in dialog
 * should appear). Returns null when no schedule slot ends in that window.
 *
 * Used by the sync action to populate `checkInDue`. The caller additionally
 * filters by `isUserPresentDuringSlot` + absence of a CheckIn row (the
 * `present` and `unfilled` checks are stateful, so they stay in the service
 * layer; this function is the pure "what slot just ended?" half).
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
// Presence-overlap test (pure)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Does the membership interval overlap the slot interval?
 *
 * Standard half-open interval overlap: [joinedAt, leftAt) ∩ [slotStart, slotEnd) ≠ ∅.
 * A null `leftAt` means "still in the room" — treat the upper bound as +∞.
 *
 * Used for both:
 *   - checkInDue: caller is present during the current/recent slot → eligible
 *   - auto-0: caller was present during an expired slot → must auto-score 0
 *     if they don't submit (sync auto-0 fallback, Metis#6).
 *
 * Note this is "any overlap", not "fully covers" — joining for 1 minute of a
 * 30-min slot still counts as present. The 3-minute CHECKIN_WINDOW_MS gives a
 * grace buffer around slot-end so that briefly-present users still get the
 * check-in prompt and can avoid the auto-0.
 */
export function isUserPresentDuringSlot(
  membership: RepoMembershipInterval,
  slot: SlotBoundary
): boolean {
  const memberEnd = membership.leftAt ? membership.leftAt.getTime() : MAX_MS;
  return membership.joinedAt.getTime() < slot.end.getTime() && memberEnd > slot.start.getTime();
}

// ─────────────────────────────────────────────────────────────────────────────
// Dissolve decision (pure)
// ─────────────────────────────────────────────────────────────────────────────

export type DissolveDecision = { dissolve: boolean; reason: DissolveReason };
export type DissolveReason =
  "ALREADY_DISSOLVED" | "OWNER_NULL" | "OWNER_TIMEOUT" | "EMPTY" | "ACTIVE";

/**
 * Should the room be dissolved? Three conditions (any one → dissolve):
 *
 *   1. `room.ownerId === null` — the owner's User account was deleted
 *      (SetNull on Room.ownerId FK). The room is ownerless and should not
 *      keep accepting new presence (Metis#5 — owner-deletion → next sweep
 *      dissolves the orphaned active room).
 *
 *   2. Owner's membership is gone or stale — `lastSeenAt < now − timeoutMs`
 *      or the owner has no OPEN membership (closed via TIMEOUT sweep or LEFT).
 *      This is "owner timed out" (the lazy sweep just marked them TIMEOUT, so
 *      we read them as no-open-membership).
 *
 *   3. Zero online members — no membership with `leftAt === null` AND
 *      `lastSeenAt ≥ now − timeoutMs`.
 *
 * `memberships` MUST be the post-sweep snapshot (stale rows already marked
 * TIMEOUT). Returns `ALREADY_DISSOLVED` (dissolve:false) when the room is
 * already soft-deleted so callers can no-op.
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

  // (1) Owner account deleted (SetNull cascaded from host-side User delete).
  if (room.ownerId === null) {
    return { dissolve: true, reason: "OWNER_NULL" };
  }

  const cutoffMs = now.getTime() - timeoutMs;

  // (2) Owner timed out — no open membership for the owner, OR their
  // open membership's lastSeenAt is stale.
  const ownerOpen = memberships.find((m) => m.userId === room.ownerId && m.leftAt === null);
  if (!ownerOpen || ownerOpen.lastSeenAt.getTime() < cutoffMs) {
    return { dissolve: true, reason: "OWNER_TIMEOUT" };
  }

  // (3) Zero online members.
  const onlineCount = memberships.filter(
    (m) => m.leftAt === null && m.lastSeenAt.getTime() >= cutoffMs
  ).length;
  if (onlineCount === 0) {
    return { dissolve: true, reason: "EMPTY" };
  }

  return { dissolve: false, reason: "ACTIVE" };
}
