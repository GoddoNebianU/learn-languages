/**
 * room-view 的 repository —— 为房间页连接 Room + RoomMembership + CheckIn + User
 * 的只读 Prisma 查询。镜像 room/sync 的 repository 纪律（普通 async 函数，无
 * 领域逻辑，Prisma 类型进 / 普通 DTO 出），但是独立模块，使 T19/T21 的 repo
 * 保持不动。
 */

import { prisma } from "@/lib/db";
import { loadUserIdentityMap } from "@/lib/db/user-identity";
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
 * 两次查询加载房间元信息 + 调用者的成员/所有权标志。房间不存在或已解散时返回
 * null —— 页面把两者都当作"跳转大厅"处理（已解散的房间是没了，不值得 404）。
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
 * 房间最近带发送者名字的 CheckIn。userId 可能为 null（账号已删，SetNull）——
 * 这些行保留 slot/rating 以保证聚合精度，但显示匿名名字。由 `take` 封顶
 *（最新在前）。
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
      },
    }),
    prisma.checkIn.count({ where: { roomId: input.roomId } }),
  ]);

  // 跨库身份：业务库不存用户行，批量从身份库（lernu/auth）取展示信息。
  const identityById = await loadUserIdentityMap(rows.map((r) => r.userId));
  const checkIns: RoomStatsCheckIn[] = rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: identityById.get(r.userId ?? "")?.name ?? ANON_NAME,
    userUsername: identityById.get(r.userId ?? "")?.username ?? ANON_USERNAME,
    slotStart: r.slotStart,
    slotEnd: r.slotEnd,
    rating: r.rating,
    note: r.note,
    createdAt: r.createdAt,
  }));

  return { checkIns, totalCheckIns: total };
}
