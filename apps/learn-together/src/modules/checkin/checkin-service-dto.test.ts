import { describe, it, expect } from "vitest";
import {
  MAX_RATING,
  MIN_RATING,
  canSubmitCheckIn,
  isNoteFilled,
  isNoteRequired,
  isWithinCheckInWindow,
  isValidRating,
  normalizeNote,
} from "./checkin-service-dto";

const WINDOW_MS = 180_000; // 3 min — mirrors CHECKIN_WINDOW_MS without importing config

function dateOffset(ms: number): Date {
  return new Date(Date.now() + ms);
}

// ─────────────────────────────────────────────────────────────────────────────
// isValidRating
// ─────────────────────────────────────────────────────────────────────────────

describe("isValidRating", () => {
  it("accepts every integer in [0, 5]", () => {
    for (let r = MIN_RATING; r <= MAX_RATING; r++) {
      expect(isValidRating(r)).toBe(true);
    }
  });

  it("rejects integers outside [0, 5]", () => {
    expect(isValidRating(-1)).toBe(false);
    expect(isValidRating(6)).toBe(false);
    expect(isValidRating(100)).toBe(false);
    expect(isValidRating(-100)).toBe(false);
  });

  it("rejects non-integers", () => {
    expect(isValidRating(3.5)).toBe(false);
    expect(isValidRating(2.1)).toBe(false);
    expect(isValidRating(0.5)).toBe(false);
  });

  it("rejects non-numbers", () => {
    expect(isValidRating("3")).toBe(false);
    expect(isValidRating(null)).toBe(false);
    expect(isValidRating(undefined)).toBe(false);
    expect(isValidRating(NaN)).toBe(false);
    expect(isValidRating(Infinity)).toBe(false);
    expect(isValidRating(true)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// isNoteRequired / normalizeNote / isNoteFilled
// ─────────────────────────────────────────────────────────────────────────────

describe("isNoteRequired", () => {
  it("is false for rating 0 (didn't study — note optional)", () => {
    expect(isNoteRequired(0)).toBe(false);
  });

  it("is true for every rating in 1..5", () => {
    for (let r = 1; r <= 5; r++) {
      expect(isNoteRequired(r)).toBe(true);
    }
  });
});

describe("normalizeNote", () => {
  it("returns null for null / undefined / empty / whitespace", () => {
    expect(normalizeNote(null)).toBeNull();
    expect(normalizeNote(undefined)).toBeNull();
    expect(normalizeNote("")).toBeNull();
    expect(normalizeNote("   ")).toBeNull();
    expect(normalizeNote("\t\n")).toBeNull();
  });

  it("trims a non-empty note", () => {
    expect(normalizeNote("  hello  ")).toBe("hello");
    expect(normalizeNote("\tdid math\n")).toBe("did math");
  });

  it("preserves inner whitespace", () => {
    expect(normalizeNote("learned  react  hooks")).toBe("learned  react  hooks");
  });
});

describe("isNoteFilled", () => {
  it("is always true for rating 0 (note optional)", () => {
    expect(isNoteFilled(0, null)).toBe(true);
    expect(isNoteFilled(0, "")).toBe(true);
    expect(isNoteFilled(0, "   ")).toBe(true);
    expect(isNoteFilled(0, "studied")).toBe(true);
  });

  it("requires a non-empty note for rating > 0", () => {
    expect(isNoteFilled(1, null)).toBe(false);
    expect(isNoteFilled(3, "")).toBe(false);
    expect(isNoteFilled(5, "   ")).toBe(false);
    expect(isNoteFilled(2, undefined)).toBe(false);
  });

  it("accepts a non-empty note for rating > 0", () => {
    expect(isNoteFilled(1, "did 10 math problems")).toBe(true);
    expect(isNoteFilled(5, "  reviewed verbs  ")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// isWithinCheckInWindow  — slotEnd in (now − window, now]
// ─────────────────────────────────────────────────────────────────────────────

describe("isWithinCheckInWindow", () => {
  it("accepts a slotEnd inside the window (strictly after lower, ≤ now)", () => {
    // now = T; slotEnd at T − 90s → inside (T−180s, T].
    const now = new Date();
    const slotEnd = dateOffset(-90_000);
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(true);
  });

  it("accepts a slotEnd exactly at now (inclusive upper bound)", () => {
    const now = new Date();
    const slotEnd = new Date(now.getTime());
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(true);
  });

  it("rejects a slotEnd exactly at now − window (exclusive lower bound)", () => {
    // Mirrors findSlotEndingInWindow's `> lower` (strict) so the slot that just
    // expired is already outside — auto-0 territory.
    const now = new Date();
    const slotEnd = new Date(now.getTime() - WINDOW_MS);
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(false);
  });

  it("rejects a slotEnd older than the window", () => {
    const now = new Date();
    const slotEnd = new Date(now.getTime() - WINDOW_MS - 1_000);
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(false);
  });

  it("rejects a slotEnd in the future (> now)", () => {
    const now = new Date();
    const slotEnd = new Date(now.getTime() + 1_000);
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(false);
  });

  it("accepts a slotEnd one millisecond inside the lower bound", () => {
    const now = new Date();
    const slotEnd = new Date(now.getTime() - WINDOW_MS + 1);
    expect(isWithinCheckInWindow(slotEnd, now, WINDOW_MS)).toBe(true);
  });

  it("respects a custom windowMs", () => {
    const now = new Date();
    // 60s window: slotEnd 90s ago is outside, 30s ago is inside.
    expect(isWithinCheckInWindow(dateOffset(-90_000), now, 60_000)).toBe(false);
    expect(isWithinCheckInWindow(dateOffset(-30_000), now, 60_000)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// canSubmitCheckIn (combo guard)
// ─────────────────────────────────────────────────────────────────────────────

describe("canSubmitCheckIn", () => {
  const now = new Date();

  it("returns ok for rating 0 + null note inside the window", () => {
    expect(
      canSubmitCheckIn({
        rating: 0,
        note: null,
        slotEnd: dateOffset(-30_000),
        now,
        windowMs: WINDOW_MS,
      })
    ).toEqual({ ok: true });
  });

  it("returns ok for rating 5 + a non-empty note inside the window", () => {
    expect(
      canSubmitCheckIn({
        rating: 5,
        note: "finished the chapter",
        slotEnd: dateOffset(-30_000),
        now,
        windowMs: WINDOW_MS,
      })
    ).toEqual({ ok: true });
  });

  it("returns reason='note' for rating > 0 with empty/whitespace note", () => {
    expect(
      canSubmitCheckIn({
        rating: 3,
        note: "   ",
        slotEnd: dateOffset(-30_000),
        now,
        windowMs: WINDOW_MS,
      })
    ).toEqual({ ok: false, reason: "note" });
  });

  it("returns reason='rating' for an out-of-range rating", () => {
    expect(
      canSubmitCheckIn({
        rating: 6,
        note: "x",
        slotEnd: dateOffset(-30_000),
        now,
        windowMs: WINDOW_MS,
      })
    ).toEqual({ ok: false, reason: "rating" });
  });

  it("returns reason='window' for a slotEnd outside the window", () => {
    expect(
      canSubmitCheckIn({
        rating: 0,
        note: null,
        slotEnd: dateOffset(-WINDOW_MS - 1_000),
        now,
        windowMs: WINDOW_MS,
      })
    ).toEqual({ ok: false, reason: "window" });
  });

  it("checks rating before note (rating reason wins when both invalid)", () => {
    const r = canSubmitCheckIn({
      rating: 99,
      note: "",
      slotEnd: dateOffset(-30_000),
      now,
      windowMs: WINDOW_MS,
    });
    expect(r).toEqual({ ok: false, reason: "rating" });
  });

  it("checks note before window (note reason wins when both invalid)", () => {
    const r = canSubmitCheckIn({
      rating: 4,
      note: "",
      slotEnd: dateOffset(-WINDOW_MS - 1_000),
      now,
      windowMs: WINDOW_MS,
    });
    expect(r).toEqual({ ok: false, reason: "note" });
  });
});
