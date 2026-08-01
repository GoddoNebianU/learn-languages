import z from "zod";
import { generateValidator } from "@/utils/validate";
import { MESSAGE_MAX_LEN } from "@/config/app";
import type { CheckInDue, RepoChatMessageSummary, RepoPresenceUser } from "./sync-repository-dto";

const roomIdSchema = z.string().min(1);

// ── syncRoom ─────────────────────────────────────────────────────────────────
const schemaActionInputSyncRoom = z.object({
  roomId: roomIdSchema,
  lastMessageId: z.string().min(1).nullable().optional(),
});
export type ActionInputSyncRoom = z.infer<typeof schemaActionInputSyncRoom>;
export const validateActionInputSyncRoom = generateValidator(schemaActionInputSyncRoom);

export type ActionOutputSyncRoom = {
  success: boolean;
  message: string;
  /** When true the client must exit to the lobby; other fields absent. */
  roomDissolved: boolean;
  presence?: RepoPresenceUser[];
  messages?: RepoChatMessageSummary[];
  checkInDue?: CheckInDue;
  /** Server wall-clock at sync time — the authoritative time reference for
   * client countdowns (per Metis#6: never trust the client clock). */
  serverTime?: Date;
};

// ── sendMessage ──────────────────────────────────────────────────────────────
const schemaActionInputSendMessage = z.object({
  roomId: roomIdSchema,
  /** 1..MESSAGE_MAX_LEN characters. Empty/whitespace rejected by the service. */
  content: z.string().min(1).max(MESSAGE_MAX_LEN),
});
export type ActionInputSendMessage = z.infer<typeof schemaActionInputSendMessage>;
export const validateActionInputSendMessage = generateValidator(schemaActionInputSendMessage);

export type ActionOutputSendMessage = {
  success: boolean;
  message: string;
  messageId?: string;
};
