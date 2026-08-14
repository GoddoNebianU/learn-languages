import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import {
  LEFT_REASON,
  type RepoInputCreateRoom,
  type RepoInputGetRoomById,
  type RepoInputEnsureOpenMembership,
  type RepoInputLeaveMembership,
  type RepoInputTransferOwnership,
  type RepoInputDissolveRoom,
  type RepoInputIsOpenMember,
  type RepoInputGetActiveRooms,
  type RepoInputSearchActiveRooms,
  type RepoRoom,
  type RepoActiveRoom,
} from "./room-repository-dto";

const log = createLogger("room-repository");

/**
 * 匹配"在线"成员的 Prisma `where` 片段：leftAt 为 null 且 lastSeenAt 在
 * presence 窗口内。一个房间为大厅活跃当且仅当它至少有一条这样的成员。
 */
function onlineMembershipWhere(cutoff: Date) {
  return { leftAt: null, lastSeenAt: { gte: cutoff } };
}

export async function repoCreateRoomWithOwnerMembership(
  input: RepoInputCreateRoom
): Promise<string> {
  log.debug("Creating room with owner membership", { ownerId: input.ownerId });
  const now = new Date();
  const room = await prisma.$transaction(async (tx) => {
    const created = await tx.room.create({
      data: {
        name: input.name,
        description: input.description,
        passwordHash: input.passwordHash,
        ownerId: input.ownerId,
      },
    });
    await tx.roomMembership.create({
      data: {
        roomId: created.id,
        userId: input.ownerId,
        joinedAt: now,
        lastSeenAt: now,
      },
    });
    return created;
  });
  log.info("Room created with owner membership", { roomId: room.id, ownerId: input.ownerId });
  return room.id;
}

export async function repoGetRoomById(input: RepoInputGetRoomById): Promise<RepoRoom | null> {
  const room = await prisma.room.findUnique({ where: { id: input.id } });
  if (!room) return null;
  return {
    id: room.id,
    name: room.name,
    description: room.description,
    passwordHash: room.passwordHash,
    ownerId: room.ownerId,
    schedule: room.schedule,
    createdAt: room.createdAt,
    dissolvedAt: room.dissolvedAt,
  };
}

/**
 * 幂等地使用户成为房间的 open 成员。若已有 open 成员 → no-op。若有一条之前
 * 离开的成员 → 重开它（清 leftAt/leftReason，刷新 joinedAt/lastSeenAt）。
 * 否则创建一条新成员行。
 */
export async function repoEnsureOpenMembership(
  input: RepoInputEnsureOpenMembership
): Promise<void> {
  const now = new Date();
  const open = await prisma.roomMembership.findFirst({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
  });
  if (open) return;

  const latest = await prisma.roomMembership.findFirst({
    where: { roomId: input.roomId, userId: input.userId },
    orderBy: { joinedAt: "desc" },
  });
  if (latest) {
    await prisma.roomMembership.update({
      where: { id: latest.id },
      data: { leftAt: null, leftReason: null, joinedAt: now, lastSeenAt: now },
    });
    log.info("Reopened membership", { roomId: input.roomId, userId: input.userId });
    return;
  }

  await prisma.roomMembership.create({
    data: { roomId: input.roomId, userId: input.userId, joinedAt: now, lastSeenAt: now },
  });
  log.info("Created membership", { roomId: input.roomId, userId: input.userId });
}

/** 以原因 LEFT 关闭调用者的 open 成员。返回受影响行数
 *（0 = 原本不是 open 成员）。 */
export async function repoLeaveMembership(input: RepoInputLeaveMembership): Promise<number> {
  const result = await prisma.roomMembership.updateMany({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
    data: { leftAt: input.now, leftReason: LEFT_REASON.LEFT },
  });
  log.info("Left membership", {
    roomId: input.roomId,
    userId: input.userId,
    closed: result.count,
  });
  return result.count;
}

export async function repoTransferOwnership(input: RepoInputTransferOwnership): Promise<void> {
  await prisma.room.update({
    where: { id: input.roomId },
    data: { ownerId: input.targetUserId },
  });
  log.info("Transferred ownership", { roomId: input.roomId, targetUserId: input.targetUserId });
}

export async function repoDissolveRoom(input: RepoInputDissolveRoom): Promise<void> {
  await prisma.$transaction([
    prisma.room.update({
      where: { id: input.roomId },
      data: { dissolvedAt: input.now },
    }),
    prisma.roomMembership.updateMany({
      where: { roomId: input.roomId, leftAt: null },
      data: { leftAt: input.now, leftReason: LEFT_REASON.DISSOLVED },
    }),
  ]);
  log.info("Dissolved room", { roomId: input.roomId });
}

export async function repoIsOpenMember(input: RepoInputIsOpenMember): Promise<boolean> {
  const count = await prisma.roomMembership.count({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
  });
  return count > 0;
}

export async function repoGetActiveRooms(
  input: RepoInputGetActiveRooms
): Promise<RepoActiveRoom[]> {
  const online = onlineMembershipWhere(input.presenceCutoff);
  const rooms = await prisma.room.findMany({
    where: { dissolvedAt: null, memberships: { some: online } },
    include: { _count: { select: { memberships: { where: online } } } },
    orderBy: { createdAt: "desc" },
    take: input.take,
  });
  return rooms.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    hasPassword: r.passwordHash !== null,
    ownerId: r.ownerId,
    onlineCount: r._count.memberships,
    createdAt: r.createdAt,
  }));
}

export async function repoSearchActiveRooms(
  input: RepoInputSearchActiveRooms
): Promise<RepoActiveRoom[]> {
  const online = onlineMembershipWhere(input.presenceCutoff);
  const rooms = await prisma.room.findMany({
    where: {
      dissolvedAt: null,
      memberships: { some: online },
      OR: [
        { name: { contains: input.query, mode: "insensitive" } },
        { description: { contains: input.query, mode: "insensitive" } },
      ],
    },
    include: { _count: { select: { memberships: { where: online } } } },
    orderBy: { createdAt: "desc" },
    take: input.take,
  });
  return rooms.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    hasPassword: r.passwordHash !== null,
    ownerId: r.ownerId,
    onlineCount: r._count.memberships,
    createdAt: r.createdAt,
  }));
}
