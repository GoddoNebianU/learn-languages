import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { Prisma } from "../../../generated/prisma/client";

const log = createLogger("checkin-repository");

/** Prisma 在唯一约束冲突时抛 P2002。auto-0 写入（T21 sync + Cron）+ 本次提交
 * 写入可在 slotEnd/now 边界竞态（Metis#6）；@@unique[roomId, userId, slotStart]
 * 约束使败方命中 P2002，我们将其当作幂等 no-op（先写者胜）。 */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ─────────────────────────────────────────────────────────────────────────────
// 房间 / 成员读取（checkin 专用的最小形状）
// ─────────────────────────────────────────────────────────────────────────────

export type RepoRoomForCheckIn = {
  id: string;
  dissolvedAt: Date | null;
  schedule: unknown;
};

export async function repoGetRoomForCheckIn(opts: {
  roomId: string;
}): Promise<RepoRoomForCheckIn | null> {
  return prisma.room.findUnique({
    where: { id: opts.roomId },
    select: { id: true, dissolvedAt: true, schedule: true },
  });
}

/** 调用者当前的 open 成员（leftAt 为 null）或 null。用于 slot 期间的
 * presence 区间重叠测试（Metis#6 —— 服务端）。 */
export async function repoGetCallerOpenMembershipForCheckIn(opts: {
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

// ─────────────────────────────────────────────────────────────────────────────
// 创建 CheckIn（幂等）
// ─────────────────────────────────────────────────────────────────────────────

export type RepoCreateCheckInInput = {
  roomId: string;
  userId: string;
  slotStart: Date;
  slotEnd: Date;
  rating: number;
  note: string | null;
};

/** 创建一条 CheckIn 行。经 P2002 catch 实现幂等：若 (roomId, userId, slotStart)
 * 已存在行 —— 并发 auto-0（T21 sync/Cron）或客户端双击提交 —— 败方 no-op 并返回
 * `created: false`。先写者胜，使用户的显式自评压过竞态的 auto-0（用户的提交
 * 时间戳通常早于会触发 auto-0 的 CHECKIN_WINDOW_MS 过期）。 */
export async function repoCreateCheckIn(
  input: RepoCreateCheckInInput
): Promise<{ created: boolean }> {
  try {
    await prisma.checkIn.create({
      data: {
        roomId: input.roomId,
        userId: input.userId,
        slotStart: input.slotStart,
        slotEnd: input.slotEnd,
        rating: input.rating,
        note: input.note,
      },
    });
    return { created: true };
  } catch (e) {
    if (isUniqueViolation(e)) {
      log.debug("CheckIn already exists (idempotent no-op)", {
        roomId: input.roomId,
        userId: input.userId,
        slotStart: input.slotStart,
      });
      return { created: false };
    }
    throw e;
  }
}
