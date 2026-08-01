/**
 * Repository-layer DTOs for the room module + the leftReason string constants.
 *
 * leftReason is a plain String? column (no Prisma enum) so the values are
 * centralized here to keep service/repository/agent callers consistent.
 */

/** Why a RoomMembership row was closed. Stored on RoomMembership.leftReason. */
export const LEFT_REASON = {
  /** Member called leaveRoom voluntarily. */
  LEFT: "LEFT",
  /** Presence timed out (lastSeenAt stale); set by sync lazy-sweep / Cron. */
  TIMEOUT: "TIMEOUT",
  /** Owner dissolved the room; all open memberships closed with this. */
  DISSOLVED: "DISSOLVED",
} as const;
export type LeftReason = (typeof LEFT_REASON)[keyof typeof LEFT_REASON];

/** Room shape returned to the service layer (plain, no Prisma coupling). */
export type RepoRoom = {
  id: string;
  name: string;
  description: string;
  passwordHash: string | null;
  ownerId: string | null;
  schedule: unknown;
  createdAt: Date;
  dissolvedAt: Date | null;
};

/** Active-room summary for the lobby (getActiveRooms / searchRooms). */
export type RepoActiveRoom = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  onlineCount: number;
  createdAt: Date;
};

export type RepoInputCreateRoom = {
  name: string;
  description: string;
  passwordHash: string | null;
  ownerId: string;
};

export type RepoInputGetRoomById = { id: string };

export type RepoInputEnsureOpenMembership = { roomId: string; userId: string };

export type RepoInputLeaveMembership = {
  roomId: string;
  userId: string;
  now: Date;
};

export type RepoInputTransferOwnership = {
  roomId: string;
  targetUserId: string;
};

export type RepoInputDissolveRoom = {
  roomId: string;
  now: Date;
};

export type RepoInputIsOpenMember = {
  roomId: string;
  userId: string;
};

export type RepoInputGetActiveRooms = {
  now: Date;
  presenceCutoff: Date;
  take: number;
};

export type RepoInputSearchActiveRooms = {
  query: string;
  now: Date;
  presenceCutoff: Date;
  take: number;
};
