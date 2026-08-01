import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { CHECKIN_WINDOW_MS, PRESENCE_TIMEOUT_MS, SLOT_MINUTES } from "@/config/app";
import { Prisma } from "../../../generated/prisma/client";
import {
  enumerateSlots,
  isUserPresentDuringSlot,
  parseSchedule,
  shouldDissolve,
} from "./sync-service-dto";
import {
  LEFT_REASON,
  type RepoInputAutoZero,
  type RepoInputCreateMessage,
  type RepoInputDissolveIfStale,
  type RepoInputFindCheckInDue,
  type RepoInputGetMessagesAfter,
  type RepoInputGetPresence,
  type RepoInputHeartbeat,
  type RepoInputSweepStale,
  type RepoChatMessageSummary,
  type RepoMembershipSnapshot,
  type RepoPresenceUser,
} from "./sync-repository-dto";

const log = createLogger("sync-repository");

/** Prisma throws this error code on a unique-constraint violation. The auto-0
 * create + this guard together form the idempotent upsert pattern (Metis#2,
 * Metis#6): a sync and a Cron (or a sync and submitCheckIn) can race to write
 * the same (roomId, userId, slotStart); the loser hits P2002 and we no-op. */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ─────────────────────────────────────────────────────────────────────────────
// Room / membership reads
// ─────────────────────────────────────────────────────────────────────────────

export type RepoRoomForSync = {
  id: string;
  ownerId: string | null;
  dissolvedAt: Date | null;
  schedule: unknown;
};

export async function repoGetRoomForSync(opts: {
  roomId: string;
}): Promise<RepoRoomForSync | null> {
  const room = await prisma.room.findUnique({
    where: { id: opts.roomId },
    select: { id: true, ownerId: true, dissolvedAt: true, schedule: true },
  });
  return room;
}

/** Caller's currently-open membership (leftAt null) or null. */
export async function repoGetCallerOpenMembership(opts: {
  roomId: string;
  userId: string;
}): Promise<{ joinedAt: Date; leftAt: null } | null> {
  const m = await prisma.roomMembership.findFirst({
    where: { roomId: opts.roomId, userId: opts.userId, leftAt: null },
    select: { joinedAt: true, leftAt: true },
  });
  if (!m || m.leftAt !== null) return null;
  return { joinedAt: m.joinedAt, leftAt: null };
}

async function repoLoadMembershipSnapshots(roomId: string): Promise<RepoMembershipSnapshot[]> {
  const rows = await prisma.roomMembership.findMany({
    where: { roomId },
    select: { userId: true, joinedAt: true, lastSeenAt: true, leftAt: true },
  });
  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// Heartbeat (caller refresh)
// ─────────────────────────────────────────────────────────────────────────────

/** Refresh the caller's open-membership lastSeenAt. Returns false if the
 * caller had no open membership in this room (membership guard signal). */
export async function repoHeartbeat(input: RepoInputHeartbeat): Promise<boolean> {
  const result = await prisma.roomMembership.updateMany({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
    data: { lastSeenAt: input.now },
  });
  return result.count > 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Lazy presence sweep (room-scoped)
// ─────────────────────────────────────────────────────────────────────────────

/** Mark stale OPEN memberships in the room as TIMEOUT (leftAt=now). Returns
 * the number of rows closed. Idempotent: the `leftAt: null` filter means a
 * concurrent sweeper's writes are skipped. */
export async function repoSweepStaleMemberships(input: RepoInputSweepStale): Promise<number> {
  const cutoff = new Date(input.now.getTime() - input.timeoutMs);
  const result = await prisma.roomMembership.updateMany({
    where: { roomId: input.roomId, leftAt: null, lastSeenAt: { lt: cutoff } },
    data: { leftAt: input.now, leftReason: LEFT_REASON.TIMEOUT },
  });
  if (result.count > 0) {
    log.info("Swept stale memberships", { roomId: input.roomId, count: result.count });
  }
  return result.count;
}

// ─────────────────────────────────────────────────────────────────────────────
// Auto-0 (per-user expired-slot fallback)
// ─────────────────────────────────────────────────────────────────────────────

/** Auto-score 0 on every check-in slot in the user's membership interval that
 * ended before `now − CHECKIN_WINDOW_MS` and has no CheckIn row yet.
 *
 * Idempotent via create + catch P2002 — races against submitCheckIn (T23) and
 * the Cron's own auto-0 are no-ops for the loser (Metis#2 / Metis#6). Returns
 * the number of new auto-0 rows written. */
export async function repoAutoZeroExpiredSlots(input: RepoInputAutoZero): Promise<number> {
  const schedule = parseSchedule(input.schedule);
  if (schedule.length === 0) return 0;
  const cutoffMs = input.now.getTime() - CHECKIN_WINDOW_MS;
  // Extend `fromMs` back one slot width so a slot that started just before
  // the user joined (but still overlaps their membership) is enumerated;
  // isUserPresentDuringSlot filters it back out when there's no real overlap.
  const slotMs = SLOT_MINUTES * 60_000;
  const fromMs = input.membership.joinedAt.getTime() - slotMs;
  const slots = enumerateSlots(schedule, fromMs, cutoffMs);
  let written = 0;
  for (const slot of slots) {
    if (slot.end.getTime() >= cutoffMs) continue;
    if (!isUserPresentDuringSlot(input.membership, slot)) continue;
    try {
      await prisma.checkIn.create({
        data: {
          roomId: input.roomId,
          userId: input.userId,
          slotStart: slot.start,
          slotEnd: slot.end,
          rating: 0,
          note: null,
        },
      });
      written++;
    } catch (e) {
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }
  if (written > 0) {
    log.info("Auto-0 written", {
      roomId: input.roomId,
      userId: input.userId,
      count: written,
    });
  }
  return written;
}

// ─────────────────────────────────────────────────────────────────────────────
// Dissolve-if-stale (single-room)
// ─────────────────────────────────────────────────────────────────────────────

export type RepoDissolveResult = { dissolved: boolean; reason: string };

/** Re-load the room + memberships (post-sweep) and dissolve if shouldDissolve
 * says so. The dissolve write is conditional on `dissolvedAt: null` so two
 * concurrent syncs can't double-dissolve; the loser's `updateMany` affects 0
 * rows and we treat it as already-dissolved. */
export async function repoDissolveIfStale(
  input: RepoInputDissolveIfStale
): Promise<RepoDissolveResult> {
  const room = await prisma.room.findUnique({
    where: { id: input.roomId },
    select: { id: true, ownerId: true, dissolvedAt: true },
  });
  if (!room) return { dissolved: false, reason: "NOT_FOUND" };
  if (room.dissolvedAt !== null) return { dissolved: false, reason: "ALREADY_DISSOLVED" };

  const memberships = await repoLoadMembershipSnapshots(input.roomId);
  const decision = shouldDissolve(
    { id: room.id, ownerId: room.ownerId, dissolvedAt: room.dissolvedAt },
    memberships,
    input.now,
    input.timeoutMs
  );
  if (!decision.dissolve) return { dissolved: false, reason: decision.reason };

  await prisma.$transaction([
    prisma.room.updateMany({
      where: { id: input.roomId, dissolvedAt: null },
      data: { dissolvedAt: input.now },
    }),
    prisma.roomMembership.updateMany({
      where: { roomId: input.roomId, leftAt: null },
      data: { leftAt: input.now, leftReason: LEFT_REASON.DISSOLVED },
    }),
  ]);
  log.info("Room dissolved (lazy/cron)", { roomId: input.roomId, reason: decision.reason });
  return { dissolved: true, reason: decision.reason };
}

// ─────────────────────────────────────────────────────────────────────────────
// Presence / messages / check-in-due (read side)
// ─────────────────────────────────────────────────────────────────────────────

export async function repoGetPresence(input: RepoInputGetPresence): Promise<RepoPresenceUser[]> {
  const rows = await prisma.roomMembership.findMany({
    where: { roomId: input.roomId, leftAt: null, lastSeenAt: { gte: input.cutoff } },
    select: { user: { select: { id: true, name: true, username: true, image: true } } },
  });
  // user can be null if the account was deleted (SetNull on FK). Such rows
  // have no displayable identity — drop them from the presence list.
  return rows
    .filter(
      (r): r is { user: { id: string; name: string; username: string; image: string | null } } =>
        r.user !== null
    )
    .map((r) => ({
      userId: r.user.id,
      name: r.user.name,
      username: r.user.username,
      image: r.user.image,
    }));
}

export async function repoGetMessagesAfter(
  input: RepoInputGetMessagesAfter
): Promise<RepoChatMessageSummary[]> {
  let cursorCreatedAt: Date | null = null;
  if (input.lastMessageId) {
    const last = await prisma.chatMessage.findUnique({
      where: { id: input.lastMessageId },
      select: { createdAt: true },
    });
    if (last) cursorCreatedAt = last.createdAt;
  }
  const rows = await prisma.chatMessage.findMany({
    where: {
      roomId: input.roomId,
      ...(cursorCreatedAt ? { createdAt: { gt: cursorCreatedAt } } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: input.take,
    select: {
      id: true,
      userId: true,
      content: true,
      createdAt: true,
      user: { select: { name: true, username: true, image: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    content: r.content,
    createdAt: r.createdAt,
    senderName: r.user?.name ?? "",
    senderUsername: r.user?.username ?? "",
    senderImage: r.user?.image ?? null,
  }));
}

/** If the caller has NO CheckIn for the given slot, return the slot (the client
 * shows the dialog). Otherwise null. Per Metis#6 the caller must also be
 * "present" during the slot — that's the service's job to verify before
 * calling this. */
export async function repoFindCheckInDue(
  input: RepoInputFindCheckInDue
): Promise<{ slotStart: Date; slotEnd: Date } | null> {
  const existing = await prisma.checkIn.findUnique({
    where: {
      roomId_userId_slotStart: {
        roomId: input.roomId,
        userId: input.userId,
        slotStart: input.slotStart,
      },
    },
    select: { id: true },
  });
  if (existing) return null;
  return { slotStart: input.slotStart, slotEnd: input.slotEnd };
}

// ─────────────────────────────────────────────────────────────────────────────
// Create message
// ─────────────────────────────────────────────────────────────────────────────

export async function repoCreateMessage(input: RepoInputCreateMessage): Promise<string> {
  const msg = await prisma.chatMessage.create({
    data: { roomId: input.roomId, userId: input.userId, content: input.content },
    select: { id: true },
  });
  log.debug("Message created", { roomId: input.roomId, userId: input.userId, messageId: msg.id });
  return msg.id;
}

// Re-export for the service layer so callers don't need to know the default.
export { PRESENCE_TIMEOUT_MS };
