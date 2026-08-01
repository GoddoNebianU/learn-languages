/**
 * Repository-layer DTOs for the sync module.
 *
 * The sync module is the realtime heart of a room: every ~3s each online
 * member's client calls syncRoom, which (1) refreshes the caller's heartbeat,
 * (2) lazily sweeps stale memberships in the room, (3) auto-zeros the caller's
 * expired-but-unfilled check-in slots, (4) dissolves the room if it has no
 * owner / owner timed out / zero online members, and (5) returns presence,
 * new messages, and the next due check-in slot. The Cron sweep
 * (app/api/cron/sweep) replays (2)+(3)+(4) over the whole DB so offline users
 * and abandoned rooms still get cleaned up.
 *
 * All Date-typed values are UTC instants; we never store local time.
 */

// Re-export so service/repository/cron call sites use a single LEFT_REASON
// source. room-repository-dto owns the canonical constants; sync writes
// TIMEOUT (lazy sweep + cron) and DISSOLVED (room dissolution) and so depends
// on those values being identical to the ones room-repository writes.
export { LEFT_REASON, type LeftReason } from "../room/room-repository-dto";

// ─────────────────────────────────────────────────────────────────────────────
// Snapshot types passed into pure domain functions (no Prisma coupling)
// ─────────────────────────────────────────────────────────────────────────────

/** Minimal room shape needed for the dissolve decision. */
export type RepoRoomForDissolve = {
  id: string;
  ownerId: string | null;
  dissolvedAt: Date | null;
};

/** Minimal membership shape needed for both presence-overlap and dissolve
 * checks. `userId` is nullable because User account deletion SetNulls the FK;
 * the dissolve check matches on `userId === room.ownerId` so null-user rows
 * simply never match an owner. */
export type RepoMembershipSnapshot = {
  userId: string | null;
  joinedAt: Date;
  lastSeenAt: Date;
  leftAt: Date | null;
};

/** Membership shape used by the presence-overlap test (slot coverage). */
export type RepoMembershipInterval = {
  joinedAt: Date;
  leftAt: Date | null;
};

/** A presence-list row returned to the client (denormalized User fields). */
export type RepoPresenceUser = {
  userId: string;
  name: string;
  username: string;
  image: string | null;
};

/** A check-in slot the caller owes (returned as `checkInDue` in the sync
 * payload). Defined at the lowest DTO layer so service + action layers share
 * the same shape without import cycles. */
export type CheckInDue = { slotStart: Date; slotEnd: Date };

/** A chat-message row returned to the client (denormalized sender fields). */
export type RepoChatMessageSummary = {
  id: string;
  userId: string | null;
  content: string;
  createdAt: Date;
  senderName: string;
  senderUsername: string;
  senderImage: string | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// Repo input types
// ─────────────────────────────────────────────────────────────────────────────

export type RepoInputHeartbeat = {
  roomId: string;
  userId: string;
  now: Date;
};

export type RepoInputSweepStale = {
  roomId: string;
  now: Date;
  timeoutMs: number;
};

export type RepoInputAutoZero = {
  roomId: string;
  userId: string;
  /** Caller's CURRENT OPEN membership interval (joinedAt..null). */
  membership: RepoMembershipInterval;
  /** Room.schedule — array of { startMin, endMin }. */
  schedule: unknown;
  now: Date;
};

export type RepoInputDissolveIfStale = {
  roomId: string;
  now: Date;
  timeoutMs: number;
};

export type RepoInputGetPresence = {
  roomId: string;
  cutoff: Date;
};

export type RepoInputGetMessagesAfter = {
  roomId: string;
  /** Id of the last message the client has; null/empty → latest 50. */
  lastMessageId: string | null;
  take: number;
};

export type RepoInputFindCheckInDue = {
  roomId: string;
  userId: string;
  /** Concrete Date bounds of the slot to check (from computeSlotBoundaries). */
  slotStart: Date;
  slotEnd: Date;
};

export type RepoInputCreateMessage = {
  roomId: string;
  userId: string;
  content: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Cron input
// ─────────────────────────────────────────────────────────────────────────────

export type RepoInputCronSweepAllRooms = {
  now: Date;
  timeoutMs: number;
  /** Bound for "recently modified membership" scan window (ms back from now). */
  membershipRecencyMs: number;
};
