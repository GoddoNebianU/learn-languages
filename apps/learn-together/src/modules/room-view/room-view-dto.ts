/**
 * DTOs for the room-view module — read-only data the room PAGE needs (room
 * metadata, membership/ownership flags, and a CheckIn stats snapshot).
 *
 * room-view is intentionally a SEPARATE module from room/sync (T19/T21): it
 * only READS, never writes, and it joins Room + RoomMembership + CheckIn +
 * User for page rendering — a concern neither room nor sync owns. Adding
 * read queries here keeps the T19/T21 modules untouched ("只调").
 */

import type { ScheduleSlot } from "@/modules/sync/sync-service-dto";

/** Room metadata + the caller's relationship to it (member? owner?). */
export type RoomView = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  /** Parsed daily schedule windows (minute-of-day offsets). Empty if unset. */
  schedule: ScheduleSlot[];
  createdAt: Date;
  dissolvedAt: Date | null;
  /** True iff the caller currently has an OPEN membership (leftAt null). */
  isMember: boolean;
  /** True iff the caller is the room owner. */
  isOwner: boolean;
};

/** One CheckIn row joined with its (denormalized) sender fields, for stats. */
export type RoomStatsCheckIn = {
  id: string;
  userId: string | null;
  userName: string;
  userUsername: string;
  slotStart: Date;
  slotEnd: Date;
  rating: number;
  note: string | null;
  createdAt: Date;
};

/** Point-in-time stats snapshot for the Statistics tab. */
export type RoomStats = {
  /** Most-recent CheckIns (capped) — newest first. */
  checkIns: RoomStatsCheckIn[];
  totalCheckIns: number;
};

export type RepoInputGetRoomView = { roomId: string; userId: string };
export type RepoInputGetRoomStats = { roomId: string; take: number };
