"use server";

import { requireUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import { serviceSyncRoom, serviceSendMessage } from "./sync-service";
import {
  validateActionInputSyncRoom,
  validateActionInputSendMessage,
  type ActionOutputSyncRoom,
  type ActionOutputSendMessage,
} from "./sync-action-dto";

/**
 * Realtime sync. ~3s polling drives presence/chat/heartbeat/check-in/dissolve.
 * Server-action auth + membership + dissolvedAt guards live in the service.
 *
 * Returns `roomDissolved: true` for both "already dissolved" and "this sync
 * dissolved it" — the client treats both as "exit to lobby".
 */
export async function syncRoom(input: unknown): Promise<ActionOutputSyncRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return { ...UNAUTHORIZED_RESULT, roomDissolved: false };
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSyncRoom(input);
    return serviceSyncRoom({
      roomId: validated.roomId,
      userId: auth,
      lastMessageId: validated.lastMessageId ?? null,
    });
  }, "Failed to sync room");
}

/**
 * Send a chat message. Member-only, content length capped at MESSAGE_MAX_LEN
 * (Metis#8 — anti-abuse; "unlimited messages" means unlimited count, not
 * unlimited per-message length).
 */
export async function sendMessage(input: unknown): Promise<ActionOutputSendMessage> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSendMessage(input);
    return serviceSendMessage({
      roomId: validated.roomId,
      userId: auth,
      content: validated.content,
    });
  }, "Failed to send message");
}
