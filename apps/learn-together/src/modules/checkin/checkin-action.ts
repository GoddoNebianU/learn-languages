"use server";

import { requireUserId } from "@/modules/shared/action-utils";
import { withActionErrorHandling } from "@/lib/action-result";
import { serviceSubmitCheckIn } from "./checkin-service";
import {
  validateActionInputSubmitCheckIn,
  type ActionOutputSubmitCheckIn,
} from "./checkin-action-dto";

/**
 * Submit a user-posted check-in self-rating (T23). Member-only; window +
 * presence + schedule + rating/note guards live in the service. Idempotent via
 * @@unique[roomId, userId, slotStart] (P2002 catch) so a concurrent auto-0
 * (T21 sync/Cron) or client double-submit is a no-op for the loser (Metis#6).
 *
 * The caller MUST be present during the slot (server-side membership interval
 * check) — the client clock is never trusted for eligibility.
 */
export async function submitCheckIn(input: unknown): Promise<ActionOutputSubmitCheckIn> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSubmitCheckIn(input);
    return serviceSubmitCheckIn({
      roomId: validated.roomId,
      userId,
      slotStart: validated.slotStart,
      slotEnd: validated.slotEnd,
      rating: validated.rating,
      note: validated.note ?? null,
    });
  }, "Failed to submit check-in");
}
