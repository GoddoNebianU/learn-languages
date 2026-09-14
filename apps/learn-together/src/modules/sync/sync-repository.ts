import { prisma } from "@/lib/db";
import { loadUserIdentityMap } from "@/lib/db/user-identity";
import { createLogger } from "@/lib/logger";
import { CHECKIN_WINDOW_MS, SLOT_MINUTES } from "@/config/app";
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

/** Prisma 在唯一约束冲突时抛此错误码。auto-0 写入 + 此守卫共同构成幂等 upsert
 * 模式（Metis#2、Metis#6）：一个 sync 和一个 Cron（或一个 sync 和
 * submitCheckIn）可能竞相写同一个 (roomId, userId, slotStart)；败方命中 P2002，
 * 我们 no-op。 */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ─────────────────────────────────────────────────────────────────────────────
// 房间 / 成员读取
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

/** 调用者当前的 open 成员（leftAt 为 null）或 null。 */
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
  // findmany-no-take: 单房间全量成员快照——sync/presence 语义需要完整集合
  const rows = await prisma.roomMembership.findMany({
    where: { roomId },
    select: { userId: true, joinedAt: true, lastSeenAt: true, leftAt: true },
  });
  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// 心跳（调用者刷新）
// ─────────────────────────────────────────────────────────────────────────────

/** 刷新调用者 open 成员的 lastSeenAt。若调用者在本房间无 open 成员则返回 false
 *（成员守卫信号）。 */
export async function repoHeartbeat(input: RepoInputHeartbeat): Promise<boolean> {
  const result = await prisma.roomMembership.updateMany({
    where: { roomId: input.roomId, userId: input.userId, leftAt: null },
    data: { lastSeenAt: input.now },
  });
  return result.count > 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 懒 presence 清理（房间作用域）
// ─────────────────────────────────────────────────────────────────────────────

/** 把房间内过期的 OPEN 成员标记为 TIMEOUT（leftAt=now）。返回关闭行数。幂等：
 * `leftAt: null` 过滤使并发清理器的写入被跳过。 */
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
// Auto-0（每用户过期 slot 兜底）
// ─────────────────────────────────────────────────────────────────────────────

/** 对用户成员区间内每个在 `now − CHECKIN_WINDOW_MS` 前结束且尚无 CheckIn 行的
 * 打卡 slot 自动评 0。
 *
 * 经 create + catch P2002 实现幂等 —— 与 submitCheckIn（T23）和 Cron 自身的
 * auto-0 的竞态对败方是 no-op（Metis#2 / Metis#6）。返回新写的 auto-0 行数。 */
export async function repoAutoZeroExpiredSlots(input: RepoInputAutoZero): Promise<number> {
  const schedule = parseSchedule(input.schedule);
  if (schedule.length === 0) return 0;
  const cutoffMs = input.now.getTime() - CHECKIN_WINDOW_MS;
  // 把 `fromMs` 往前扩一个 slot 宽度，使恰在用户加入前开始（但仍在成员区间内
  // 有重叠）的 slot 被枚举到；isUserPresentDuringSlot 在无真实重叠时把它过滤掉。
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
// 过期即解散（单房间）
// ─────────────────────────────────────────────────────────────────────────────

export type RepoDissolveResult = { dissolved: boolean; reason: string };

/** 重新加载房间 + 成员（清理后），若 shouldDissolve 说该解散则解散。解散写入
 * 以 `dissolvedAt: null` 为条件，使两个并发 sync 不会重复解散；败者的
 * `updateMany` 影响 0 行，我们将其当作已解散处理。 */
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
// presence / 消息 / check-in-due（读侧）
// ─────────────────────────────────────────────────────────────────────────────

export async function repoGetPresence(input: RepoInputGetPresence): Promise<RepoPresenceUser[]> {
  // findmany-no-take: 单房间在线成员全量——presence 展示语义需要完整集合
  const rows = await prisma.roomMembership.findMany({
    where: { roomId: input.roomId, leftAt: null, lastSeenAt: { gte: input.cutoff } },
    select: { userId: true },
  });
  // 账号已删的用户不在身份库（lernu/auth）里 —— 这些行没有可显示的身份，
  // 从 presence 列表里丢弃（与拆库前 FK SetNull 后 user=null 的行为一致）。
  const identityById = await loadUserIdentityMap(rows.map((r) => r.userId));
  return rows
    .filter(
      (r): r is (typeof rows)[number] & { userId: string } =>
        r.userId !== null && identityById.has(r.userId)
    )
    .map((r) => {
      const identity = identityById.get(r.userId)!;
      return {
        userId: identity.id,
        name: identity.name,
        username: identity.username,
        image: identity.image,
      };
    });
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
    },
  });
  // 跨库身份：批量取发送者展示信息（账号已删的 userId 不在身份库 → 空回退）。
  const identityById = await loadUserIdentityMap(rows.map((r) => r.userId));
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    content: r.content,
    createdAt: r.createdAt,
    senderName: identityById.get(r.userId ?? "")?.name ?? "",
    senderUsername: identityById.get(r.userId ?? "")?.username ?? "",
    senderImage: identityById.get(r.userId ?? "")?.image ?? null,
  }));
}

/** 若调用者对给定 slot 没有 CheckIn，返回该 slot（客户端显示对话框）。否则
 * null。依 Metis#6，调用者还必须在该 slot 期间"在场" —— 那由 service 在调用此
 * 函数前验证。 */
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
// 创建消息
// ─────────────────────────────────────────────────────────────────────────────

export async function repoCreateMessage(input: RepoInputCreateMessage): Promise<string> {
  const msg = await prisma.chatMessage.create({
    data: { roomId: input.roomId, userId: input.userId, content: input.content },
    select: { id: true },
  });
  log.debug("Message created", { roomId: input.roomId, userId: input.userId, messageId: msg.id });
  return msg.id;
}
