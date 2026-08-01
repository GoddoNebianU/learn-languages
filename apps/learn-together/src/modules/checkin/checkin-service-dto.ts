/**
 * Service-layer DTOs + PURE side-effect-free domain functions for the check-in
 * module (T23). Mirrors the sync/room three-layer discipline: every testable
 * rule lives here, imports NOTHING (no db/auth/env/config), and is unit-tested
 * by vitest without DATABASE_URL/BETTER_AUTH_SECRET (see learnings.md T19 #2).
 *
 * These functions encode the check-in validation rules shared by submitCheckIn
 * (client-posted self-rating) and tested independently of the DB:
 *   - isValidRating          : integer in [0, 5]
 *   - isNoteRequired         : rating > 0 → must describe what was learned
 *   - normalizeNote          : trim; null when empty
 *   - isNoteFilled           : does the (trimmed) note satisfy the rule?
 *   - isWithinCheckInWindow  : slotEnd in (now − window, now] (lower exclusive)
 *   - canSubmitCheckIn       : combo guard used by both client UI + service
 *
 * Rating semantics: 0 = "didn't study" (note optional); 1..5 = self-rating
 * (note REQUIRED, non-empty — "briefly describe what you learned"). The auto-0
 * fallback (T21 sync + Cron) writes rating=0 note=null for slots the user
 * never submitted; THIS module only handles user-posted check-ins.
 *
 * `windowMs` is ALWAYS passed explicitly by the service layer (from
 * @/config/app CHECKIN_WINDOW_MS); the dto never imports config so it stays
 * pure and testable in isolation.
 */

export const MIN_RATING = 0;
export const MAX_RATING = 5;

// ─────────────────────────────────────────────────────────────────────────────
// Service input/output types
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
// Pure validation helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Is `rating` an integer in [MIN_RATING, MAX_RATING]? */
export function isValidRating(rating: unknown): boolean {
  return (
    typeof rating === "number" &&
    Number.isInteger(rating) &&
    rating >= MIN_RATING &&
    rating <= MAX_RATING
  );
}

/** A rating > 0 requires a note (the user claims to have studied → describe
 * what). rating = 0 means "didn't study" → note optional. */
export function isNoteRequired(rating: number): boolean {
  return rating > MIN_RATING;
}

/** Trim the note; return null when empty/whitespace so the DB stores NULL
 * rather than "". */
export function normalizeNote(note: string | null | undefined): string | null {
  if (note === null || note === undefined) return null;
  const trimmed = note.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** Does the (trimmed) note satisfy the "required when rating > 0" rule?
 * For rating = 0 the note is always considered "filled" (it's optional). */
export function isNoteFilled(rating: number, note: string | null | undefined): boolean {
  if (!isNoteRequired(rating)) return true;
  return normalizeNote(note) !== null;
}

/** Is `slotEnd` inside the half-open check-in window (now − window, now]?
 *
 * Server-authoritative: the service calls this with the SERVER's `now`, never
 * the client clock (Metis#6 — never trust the client clock). The lower bound
 * is EXCLUSIVE so a slot that ended exactly `window` ago is already expired
 * (mirrors findSlotEndingInWindow's `> lower` check in sync-service-dto). */
export function isWithinCheckInWindow(slotEnd: Date, now: Date, windowMs: number): boolean {
  const lower = now.getTime() - windowMs;
  const t = slotEnd.getTime();
  return t > lower && t <= now.getTime();
}

/** Combined "can this check-in be submitted?" guard. Returns {ok, reason}.
 * Used by the service layer (server-authoritative now) AND mirrored by the
 * client dialog for instant pre-submit feedback. */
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
