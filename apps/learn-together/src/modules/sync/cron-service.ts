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
 * Global per-minute Cron sweep. Non-optional (Metis#2) — it is the only thing
 * that:
 *   - auto-zeros offline users' expired-but-unfilled check-in slots (sync
 *     auto-0 only fires for users who keep syncing), AND
 *   - dissolves rooms when nobody is syncing (an empty room has no caller to
 *     run the in-sync lazy dissolve).
 *
 * For every non-dissolved room:
 *   1. Lazy-sweep stale memberships (same updateMany as sync).
 *   2. Re-check `shouldDissolve`; if true, soft-dissolve the room + close its
 *      open memberships (DISSOLVED).
 *   3. For each user with a recently-modified membership (open OR closed
 *      within AUTOZERO_LOOKBACK_MS), auto-zero their expired unfilled slots.
 *
 * Idempotent: all writes are either `updateMany where leftAt=null` (so a
 * concurrent sync's writes are skipped) or create + P2002 catch (auto-0).
 */
export async function cronSweepAllRooms(): Promise<CronSweepStats> {
  const now = new Date();
  const stats: CronSweepStats = {
    roomCount: 0,
    dissolvedCount: 0,
    sweptMemberCount: 0,
    autoZeroCount: 0,
  };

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
    // (1) Lazy sweep.
    stats.sweptMemberCount += await repoSweepStaleMemberships({
      roomId: room.id,
      now,
      timeoutMs: PRESENCE_TIMEOUT_MS,
    });

    // (2) Dissolve-if-stale.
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
      // After dissolve, no auto-0 needed (memberships closed; future slots
      // don't apply — the room is gone).
      continue;
    }

    // (3) Auto-0 for users who recently had a membership (open or just-closed)
    // in this room. Cap joinedAt at recentCutoff so a single cron tick can't
    // backfill months of slots.
    for (const m of memberships) {
      if (m.userId === null) continue;
      // Skip memberships that closed > AUTOZERO_LOOKBACK_MS ago — they had
      // ample cron ticks already to backfill.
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
