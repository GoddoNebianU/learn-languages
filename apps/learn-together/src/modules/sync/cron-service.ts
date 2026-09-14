import { createLogger } from "@/lib/logger";
import { AUTOZERO_LOOKBACK_MS, PRESENCE_TIMEOUT_MS } from "@/config/app";
import { prisma } from "@/lib/db";
import { LEFT_REASON } from "./sync-repository-dto";
import { shouldDissolve } from "./sync-service-dto";
import { repoAutoZeroExpiredSlots, repoSweepStaleMemberships } from "./sync-repository";

const log = createLogger("cron-service");

export type CronSweepStats = {
  roomCount: number;
  dissolvedCount: number;
  sweptMemberCount: number;
  autoZeroCount: number;
};

/**
 * 全局每分钟 Cron sweep。不可缺（Metis#2）—— 它是唯一做以下两件事的：
 *   - 为离线用户的过期未填打卡 slot 写 auto-0（sync auto-0 只为持续 sync 的
 *     用户触发），且
 *   - 在无人 sync 时解散房间（一个空房间没有调用者来跑 sync 内的懒解散）。
 *
 * 对每个未解散的房间：
 *   1. 懒清理过期成员（与 sync 相同的 updateMany）。
 *   2. 重新检查 `shouldDissolve`；若为 true，软解散房间 + 关闭其 open 成员
 *      （DISSOLVED）。
 *   3. 对每个近期修改过成员的用户（在 AUTOZERO_LOOKBACK_MS 内 open 或关闭），
 *      auto-0 其过期未填 slot。
 *
 * 幂等：所有写入要么是 `updateMany where leftAt=null`（使并发 sync 的写入被跳过），
 * 要么是 create + P2002 catch（auto-0）。
 */
export async function cronSweepAllRooms(): Promise<CronSweepStats> {
  const now = new Date();
  const stats: CronSweepStats = {
    roomCount: 0,
    dissolvedCount: 0,
    sweptMemberCount: 0,
    autoZeroCount: 0,
  };

  // findmany-no-take: cron 必须遍历全部活跃房间（无人房解散语义），加 take 会静默跳过
  const liveRooms = await prisma.room.findMany({
    where: { dissolvedAt: null },
    select: { id: true, ownerId: true, schedule: true },
  });
  stats.roomCount = liveRooms.length;
  if (liveRooms.length === 0) {
    log.debug("No live rooms to sweep");
    return stats;
  }

  const recentCutoff = new Date(now.getTime() - AUTOZERO_LOOKBACK_MS);

  for (const room of liveRooms) {
    // (1) 懒清理。
    stats.sweptMemberCount += await repoSweepStaleMemberships({
      roomId: room.id,
      now,
      timeoutMs: PRESENCE_TIMEOUT_MS,
    });

    // (2) 过期即解散。
    // findmany-no-take: 单房间全量成员——shouldDissolve 判定需要完整集合
    const memberships = await prisma.roomMembership.findMany({
      where: { roomId: room.id },
      select: { userId: true, joinedAt: true, lastSeenAt: true, leftAt: true },
    });
    const decision = shouldDissolve(
      { id: room.id, ownerId: room.ownerId, dissolvedAt: null },
      memberships,
      now,
      PRESENCE_TIMEOUT_MS
    );
    if (decision.dissolve) {
      await prisma.$transaction([
        prisma.room.updateMany({
          where: { id: room.id, dissolvedAt: null },
          data: { dissolvedAt: now },
        }),
        prisma.roomMembership.updateMany({
          where: { roomId: room.id, leftAt: null },
          data: { leftAt: now, leftReason: LEFT_REASON.DISSOLVED },
        }),
      ]);
      stats.dissolvedCount++;
      log.info("Cron dissolved room", { roomId: room.id, reason: decision.reason });
      // 解散后无需 auto-0（成员已关闭；未来 slot 不适用 —— 房间已没了）。
      continue;
    }

    // (3) 为本房间近期有过成员（open 或刚关闭）的用户 auto-0。把 joinedAt 盖在
    // recentCutoff 上，使单次 cron tick 不能回填几个月的 slot。
    for (const m of memberships) {
      if (m.userId === null) continue;
      // 跳过在 AUTOZERO_LOOKBACK_MS 之前关闭的成员 —— 他们已有过充足的 cron tick
      // 来回填。
      if (m.leftAt !== null && m.leftAt < recentCutoff) continue;
      const effectiveJoinedAt = new Date(Math.max(m.joinedAt.getTime(), recentCutoff.getTime()));
      const written = await repoAutoZeroExpiredSlots({
        roomId: room.id,
        userId: m.userId,
        membership: { joinedAt: effectiveJoinedAt, leftAt: m.leftAt },
        schedule: room.schedule,
        now,
      });
      stats.autoZeroCount += written;
    }
  }

  log.info("Cron sweep complete", stats);
  return stats;
}
