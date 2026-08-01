import { createLogger } from "@/lib/logger";
import { ExpectedError } from "@/lib/errors";
import { CHECKIN_WINDOW_MS, MESSAGE_MAX_LEN, PRESENCE_TIMEOUT_MS } from "@/config/app";
import {
  findSlotEndingInWindow,
  isUserPresentDuringSlot,
  parseSchedule,
  type ScheduleSlot,
} from "./sync-service-dto";
import {
  repoAutoZeroExpiredSlots,
  repoCreateMessage,
  repoDissolveIfStale,
  repoFindCheckInDue,
  repoGetCallerOpenMembership,
  repoGetMessagesAfter,
  repoGetPresence,
  repoGetRoomForSync,
  repoHeartbeat,
  repoSweepStaleMemberships,
} from "./sync-repository";
import type { CheckInDue, RepoChatMessageSummary, RepoPresenceUser } from "./sync-repository-dto";

const log = createLogger("sync-service");

const MESSAGES_TAKE = 50;

// ─────────────────────────────────────────────────────────────────────────────
// Sync result types
// ─────────────────────────────────────────────────────────────────────────────

export type ServiceSyncRoomOutput = {
  success: boolean;
  message: string;
  /** Set when the room was (or already had been) dissolved — the client must
   * exit to the lobby. When true the other fields are absent. */
  roomDissolved: boolean;
  presence?: RepoPresenceUser[];
  messages?: RepoChatMessageSummary[];
  checkInDue?: CheckInDue;
  serverTime?: Date;
};

export type ServiceSendMessageOutput = {
  success: boolean;
  message: string;
  messageId?: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// serviceSyncRoom
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Unified realtime sync. Called by every online member's client every
 * SYNC_INTERVAL_MS (~3s). One round-trip refreshes presence, fetches new
 * chat messages, advances the heartbeat, lazy-sweeps stale peers, auto-zeros
 * the caller's expired-but-unfilled check-in slots, and dissolves the room if
 * it has no owner / owner timed out / zero online. Returns:
 *
 *   - `{ roomDissolved: true }` if the room was already dissolved OR this
 *     sync dissolved it — the client must exit.
 *   - otherwise `{ presence, messages, checkInDue?, roomDissolved: false,
 *     serverTime }`.
 *
 * Guards (Metis#9): caller MUST be a current open member; the room MUST be
 * live (dissolvedAt null) — but a dissolved room returns roomDissolved rather
 * than throwing, so the client can exit gracefully on a sync that lost the
 * race with the dissolve.
 */
export async function serviceSyncRoom(input: {
  roomId: string;
  userId: string;
  lastMessageId: string | null;
}): Promise<ServiceSyncRoomOutput> {
  const { roomId, userId } = input;
  const now = new Date();

  // (1) Load room. A dissolved room returns roomDissolved so the client can
  // exit — do NOT throw (race: sync in flight when owner dissolved).
  const room = await repoGetRoomForSync({ roomId });
  if (!room) {
    log.info("Sync against missing room", { roomId, userId });
    return { success: true, message: "Room not found", roomDissolved: true };
  }
  if (room.dissolvedAt !== null) {
    return { success: true, message: "Room dissolved", roomDissolved: true };
  }

  // (2) Membership guard — caller MUST be a current open member.
  const membership = await repoGetCallerOpenMembership({ roomId, userId });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  // (3) Heartbeat: refresh caller's lastSeenAt.
  await repoHeartbeat({ roomId, userId, now });

  // (4) Lazy sweep: close stale OPEN memberships in this room.
  await repoSweepStaleMemberships({ roomId, now, timeoutMs: PRESENCE_TIMEOUT_MS });

  // (5) Auto-0 fallback for THIS caller's expired-but-unfilled slots.
  await repoAutoZeroExpiredSlots({
    roomId,
    userId,
    membership,
    schedule: room.schedule,
    now,
  });

  // (6) Dissolve-if-stale. Re-reads room (post-sweep) + memberships, runs
  // shouldDissolve (ownerId null / owner stale / 0 online). If we dissolve,
  // short-circuit with roomDissolved.
  const dissolve = await repoDissolveIfStale({ roomId, now, timeoutMs: PRESENCE_TIMEOUT_MS });
  if (
    dissolve.dissolved ||
    dissolve.reason === "ALREADY_DISSOLVED" ||
    dissolve.reason === "NOT_FOUND"
  ) {
    return { success: true, message: "Room dissolved", roomDissolved: true };
  }

  // (7) Read side: presence, messages, checkInDue.
  const presenceCutoff = new Date(now.getTime() - PRESENCE_TIMEOUT_MS);
  const [presence, messages, checkInDue] = await Promise.all([
    repoGetPresence({ roomId, cutoff: presenceCutoff }),
    repoGetMessagesAfter({ roomId, lastMessageId: input.lastMessageId, take: MESSAGES_TAKE }),
    computeCheckInDue({ roomId, userId, schedule: room.schedule, membership, now }),
  ]);

  log.debug("Sync completed", {
    roomId,
    userId,
    presenceCount: presence.length,
    messageCount: messages.length,
    hasCheckInDue: checkInDue !== null,
  });

  return {
    success: true,
    message: "Synced",
    roomDissolved: false,
    presence,
    messages,
    checkInDue: checkInDue ?? undefined,
    serverTime: now,
  };
}

/** Compute the checkInDue slot for the caller, if any: a slot that ended
 * within the grace window, that the caller was present for, with no CheckIn. */
async function computeCheckInDue(opts: {
  roomId: string;
  userId: string;
  schedule: unknown;
  membership: { joinedAt: Date; leftAt: Date | null };
  now: Date;
}): Promise<CheckInDue | null> {
  const schedule = parseSchedule(opts.schedule);
  if (schedule.length === 0) return null;
  const slot = findSlotEndingInWindow(schedule, opts.now, CHECKIN_WINDOW_MS);
  if (!slot) return null;
  if (!isUserPresentDuringSlot(opts.membership, slot)) return null;
  return repoFindCheckInDue({
    roomId: opts.roomId,
    userId: opts.userId,
    slotStart: slot.start,
    slotEnd: slot.end,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// serviceSendMessage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Send a chat message. Member-only. `content` is validated up to
 * MESSAGE_MAX_LEN at the action layer; this function re-checks the bound
 * defensively (defense-in-depth — never trust the caller) and guards on
 * membership + room-not-dissolved.
 */
export async function serviceSendMessage(input: {
  roomId: string;
  userId: string;
  content: string;
}): Promise<ServiceSendMessageOutput> {
  if (input.content.length > MESSAGE_MAX_LEN) {
    throw new ExpectedError(`Message exceeds ${MESSAGE_MAX_LEN} characters`);
  }
  if (input.content.trim().length === 0) {
    throw new ExpectedError("Message cannot be empty");
  }

  const room = await repoGetRoomForSync({ roomId: input.roomId });
  if (!room || room.dissolvedAt !== null) {
    throw new ExpectedError("Room not found or dissolved");
  }

  const membership = await repoGetCallerOpenMembership({
    roomId: input.roomId,
    userId: input.userId,
  });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  const messageId = await repoCreateMessage({
    roomId: input.roomId,
    userId: input.userId,
    content: input.content,
  });
  log.info("Message sent", { roomId: input.roomId, userId: input.userId, messageId });
  return { success: true, message: "Message sent", messageId };
}

// Re-export the pure helper for downstream T22/T23 callers + the action layer.
export { parseSchedule, type ScheduleSlot };
