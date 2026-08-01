import { createLogger } from "@/lib/logger";
import { ExpectedError } from "@/lib/errors";
import { CHECKIN_WINDOW_MS, SLOT_MINUTES } from "@/config/app";
import {
  enumerateSlots,
  isUserPresentDuringSlot,
  parseSchedule,
} from "@/modules/sync/sync-service-dto";
import {
  isNoteFilled,
  isValidRating,
  isWithinCheckInWindow,
  normalizeNote,
  type ServiceInputSubmitCheckIn,
  type ServiceOutputSubmitCheckIn,
} from "./checkin-service-dto";
import {
  repoCreateCheckIn,
  repoGetCallerOpenMembershipForCheckIn,
  repoGetRoomForCheckIn,
} from "./checkin-repository";

const log = createLogger("checkin-service");

/** True iff `slot` is one of the 30-min sub-windows of `schedule` (parsed).
 * Reuses sync's canonical slot enumerator (parseSchedule + enumerateSlots) so
 * "what is a valid slot?" has a single source of truth — does NOT modify the
 * sync module (only imports its pure helpers). Guards against fabricated
 * slotStart/slotEnd pairs that would otherwise pass the window + presence
 * checks. */
function slotMatchesSchedule(slot: { start: Date; end: Date }, schedule: unknown): boolean {
  const parsed = parseSchedule(schedule);
  if (parsed.length === 0) return false;
  const candidates = enumerateSlots(parsed, slot.start.getTime(), slot.end.getTime(), SLOT_MINUTES);
  return candidates.some(
    (s) => s.start.getTime() === slot.start.getTime() && s.end.getTime() === slot.end.getTime()
  );
}

/**
 * Submit a user-posted check-in (T23). Server-authoritative on every time-based
 * check (Metis#6 — never trust the client clock):
 *
 *   1. rating range + note-required-when-rating>0 (pure helpers, tested)
 *   2. window: slotEnd in (now − CHECKIN_WINDOW_MS, now]  (server `now`)
 *   3. room exists + not dissolved
 *   4. caller is a current OPEN member
 *   5. caller was PRESENT during this slot (membership interval overlap)
 *   6. the slot is actually one of the room's schedule 30-min sub-windows
 *   7. idempotent create (P2002 catch handles concurrent auto-0 / double-submit)
 *
 * The rating/note/window guards are pure (checkin-service-dto, unit-tested);
 * the room/membership/schedule guards are stateful and live here.
 */
export async function serviceSubmitCheckIn(
  input: ServiceInputSubmitCheckIn
): Promise<ServiceOutputSubmitCheckIn> {
  const now = new Date();

  // (1) Rating + note (pure).
  if (!isValidRating(input.rating)) {
    throw new ExpectedError("Rating must be an integer between 0 and 5");
  }
  if (!isNoteFilled(input.rating, input.note)) {
    throw new ExpectedError("Please briefly describe what you learned");
  }
  // (2) Window — server-authoritative.
  if (!isWithinCheckInWindow(input.slotEnd, now, CHECKIN_WINDOW_MS)) {
    throw new ExpectedError("The check-in window has closed");
  }

  // (3) Room exists + not dissolved.
  const room = await repoGetRoomForCheckIn({ roomId: input.roomId });
  if (!room || room.dissolvedAt !== null) {
    throw new ExpectedError("Room not found or dissolved");
  }

  // (4) Membership guard — caller MUST be a current open member.
  const membership = await repoGetCallerOpenMembershipForCheckIn({
    roomId: input.roomId,
    userId: input.userId,
  });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  // (5) Presence guard — caller was present during THIS slot (interval
  // overlap). The client cannot forge this: it depends on the server-stored
  // membership interval, not the client clock.
  if (!isUserPresentDuringSlot(membership, { start: input.slotStart, end: input.slotEnd })) {
    throw new ExpectedError("You were not present during this slot");
  }

  // (6) Schedule guard — the slot is a real 30-min sub-window of the room's
  // schedule (prevents fabricated slotStart/slotEnd).
  if (!slotMatchesSchedule({ start: input.slotStart, end: input.slotEnd }, room.schedule)) {
    throw new ExpectedError("This slot is not part of the room schedule");
  }

  // (7) Idempotent create.
  const note = normalizeNote(input.note);
  const { created } = await repoCreateCheckIn({
    roomId: input.roomId,
    userId: input.userId,
    slotStart: input.slotStart,
    slotEnd: input.slotEnd,
    rating: input.rating,
    note,
  });

  log.info("Check-in submitted", {
    roomId: input.roomId,
    userId: input.userId,
    slotStart: input.slotStart,
    rating: input.rating,
    created,
  });

  return { success: true, message: "Check-in submitted" };
}
