import z from "zod";
import { generateValidator } from "@/utils/validate";

/** Hard cap on the optional note length (characters). The DB column is
 * @db.Text (effectively unlimited); this is an anti-abuse bound only, keeping
 * the check-in note a "brief description" rather than an essay. */
const NOTE_MAX_LEN = 5_000;

const roomIdSchema = z.string().min(1);

// ── submitCheckIn ────────────────────────────────────────────────────────────
//
// `slotStart`/`slotEnd` arrive as ISO strings (RSC flight serialization of the
// Date the client read from store.checkInDue). `z.coerce.date()` parses them
// back into Date instances. `rating` is validated 0..5 here (action-layer
// guard) AND re-validated in the service (defense-in-depth — never trust the
// caller).
const schemaActionInputSubmitCheckIn = z.object({
  roomId: roomIdSchema,
  slotStart: z.coerce.date(),
  slotEnd: z.coerce.date(),
  rating: z.number().int().min(0).max(5),
  note: z.string().max(NOTE_MAX_LEN).nullable().optional(),
});
export type ActionInputSubmitCheckIn = z.infer<typeof schemaActionInputSubmitCheckIn>;
export const validateActionInputSubmitCheckIn = generateValidator(schemaActionInputSubmitCheckIn);

export type ActionOutputSubmitCheckIn = {
  success: boolean;
  message: string;
};
