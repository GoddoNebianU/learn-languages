/**
 * Repository for room-view — read-only Prisma queries that join Room +
 * RoomMembership + CheckIn + User for the room page. Mirrors the room/sync
 * repo discipline (plain async fns, no domain logic, Prisma-typed in / plain
 * DTO out) but is a separate module so T19/T21 repos stay untouched.
 */

import { prisma } from "@/lib/db";
import { parseSchedule } from "@/modules/sync/sync-service-dto";
import type {
  RepoInputGetRoomStats,
  RepoInputGetRoomView,
  RoomStatsCheckIn,
  RoomView,
} from "./room-view-dto";

type RoomRow = {
  id: string;
  name: string;
  description: string;
  passwordHash: string | null;
  ownerId: string | null;
  schedule: unknown;
  createdAt: Date;
  dissolvedAt: Date | null;
};

/**
 * Load room metadata + the caller's membership/ownership flags in two queries.
 * Returns null when the room does not exist OR is dissolved — the page treats
 * both as "redirect to lobby" (a dissolved room is gone, not 404-worthy).
 */
export async function repoGetRoomView(input: RepoInputGetRoomView): Promise<RoomView | null> {
  const room = (await prisma.room.findUnique({
    where: { id: input.roomId },
    select: {
      id: true,
      name: true,
      description: true,
      passwordHash: true,
      ownerId: true,
      schedule: true,
      createdAt: true,
      dissolvedAt: true,
    },
  })) as RoomRow | null;
  if (!room || room.dissolvedAt !== null) return null;

  const open = await prisma.roomMembership.findFirst({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
    select: { id: true },
  });

  return {
    id: room.id,
    name: room.name,
    description: room.description,
    hasPassword: room.passwordHash !== null,
    ownerId: room.ownerId,
    schedule: parseSchedule(room.schedule),
    createdAt: room.createdAt,
    dissolvedAt: room.dissolvedAt,
    isMember: open !== null,
    isOwner: room.ownerId === input.userId,
  };
}

const ANON_NAME = "";
const ANON_USERNAME = "";

/**
 * Recent CheckIns for the room with sender names. userId may be null (account
 * deleted, SetNull) — those rows keep their slot/rating for aggregate accuracy
 * but show an anonymous name. Capped by `take` (newest first).
 */
export async function repoGetRoomStats(input: RepoInputGetRoomStats): Promise<{
  checkIns: RoomStatsCheckIn[];
  totalCheckIns: number;
}> {
  const [rows, total] = await Promise.all([
    prisma.checkIn.findMany({
      where: { roomId: input.roomId },
      orderBy: { slotStart: "desc" },
      take: input.take,
      select: {
        id: true,
        userId: true,
        slotStart: true,
        slotEnd: true,
        rating: true,
        note: true,
        createdAt: true,
        user: { select: { name: true, username: true } },
      },
    }),
    prisma.checkIn.count({ where: { roomId: input.roomId } }),
  ]);

  const checkIns: RoomStatsCheckIn[] = rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.user?.name ?? ANON_NAME,
    userUsername: r.user?.username ?? ANON_USERNAME,
    slotStart: r.slotStart,
    slotEnd: r.slotEnd,
    rating: r.rating,
    note: r.note,
    createdAt: r.createdAt,
  }));

  return { checkIns, totalCheckIns: total };
}
