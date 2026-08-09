import { createLogger } from "@/lib/logger";
import { ExpectedError } from "@/lib/errors";
import { CHECKIN_WINDOW_MS, MESSAGE_MAX_LEN, PRESENCE_TIMEOUT_MS } from "@/config/app";
import {
  findSlotEndingInWindow,
  isUserPresentDuringSlot,
  parseSchedule,
  type ScheduleSlot,
} from "./sync-service-dto";
import {
  repoAutoZeroExpiredSlots,
  repoCreateMessage,
  repoDissolveIfStale,
  repoFindCheckInDue,
  repoGetCallerOpenMembership,
  repoGetMessagesAfter,
  repoGetPresence,
  repoGetRoomForSync,
  repoHeartbeat,
  repoSweepStaleMemberships,
} from "./sync-repository";
import type { CheckInDue, RepoChatMessageSummary, RepoPresenceUser } from "./sync-repository-dto";

const log = createLogger("sync-service");

const MESSAGES_TAKE = 50;

// ─────────────────────────────────────────────────────────────────────────────
// sync 结果类型
// ─────────────────────────────────────────────────────────────────────────────

export type ServiceSyncRoomOutput = {
  success: boolean;
  message: string;
  /** 房间已（或早已）被解散时设置 —— 客户端必须退出到大厅。为 true 时其他字段
   * 缺省。 */
  roomDissolved: boolean;
  presence?: RepoPresenceUser[];
  messages?: RepoChatMessageSummary[];
  checkInDue?: CheckInDue;
  serverTime?: Date;
};

export type ServiceSendMessageOutput = {
  success: boolean;
  message: string;
  messageId?: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// serviceSyncRoom
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 统一实时 sync。由每个在线成员的客户端每 SYNC_INTERVAL_MS（~3s）调用。一次往返
 * 刷新 presence、拉新聊天消息、推进心跳、懒清理过期同伴、给调用者过期未填的
 * 打卡 slot 写 auto-0，并在房间无房主 / 房主超时 / 零在线时解散房间。返回：
 *
 *   - 若房间早已解散或本次 sync 解散了它 → `{ roomDissolved: true }` ——
 *     客户端必须退出。
 *   - 否则 `{ presence, messages, checkInDue?, roomDissolved: false,
 *     serverTime }`。
 *
 * 守卫（Metis#9）：调用者必须是当前 open 成员；房间必须存活（dissolvedAt 为
 * null）—— 但已解散的房间返回 roomDissolved 而非抛错，使客户端能在与解散竞态
 * 失败的 sync 上优雅退出。
 */
export async function serviceSyncRoom(input: {
  roomId: string;
  userId: string;
  lastMessageId: string | null;
}): Promise<ServiceSyncRoomOutput> {
  const { roomId, userId } = input;
  const now = new Date();

  // (1) 加载房间。已解散的房间返回 roomDissolved 使客户端可退出 ——
  // 不要抛错（竞态：sync 进行中房主解散了房间）。
  const room = await repoGetRoomForSync({ roomId });
  if (!room) {
    log.info("Sync against missing room", { roomId, userId });
    return { success: true, message: "Room not found", roomDissolved: true };
  }
  if (room.dissolvedAt !== null) {
    return { success: true, message: "Room dissolved", roomDissolved: true };
  }

  // (2) 成员守卫 —— 调用者必须是当前 open 成员。
  const membership = await repoGetCallerOpenMembership({ roomId, userId });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  // (3) 心跳：刷新调用者的 lastSeenAt。
  await repoHeartbeat({ roomId, userId, now });

  // (4) 懒清理：关闭本房间内过期的 OPEN 成员。
  await repoSweepStaleMemberships({ roomId, now, timeoutMs: PRESENCE_TIMEOUT_MS });

  // (5) 本调用者过期未填 slot 的 auto-0 兜底。
  await repoAutoZeroExpiredSlots({
    roomId,
    userId,
    membership,
    schedule: room.schedule,
    now,
  });

  // (6) 过期即解散。重读房间（清理后）+ 成员，跑 shouldDissolve（ownerId 为
  // null / 房主过期 / 零在线）。若我们解散了，用 roomDissolved 短路。
  const dissolve = await repoDissolveIfStale({ roomId, now, timeoutMs: PRESENCE_TIMEOUT_MS });
  if (
    dissolve.dissolved ||
    dissolve.reason === "ALREADY_DISSOLVED" ||
    dissolve.reason === "NOT_FOUND"
  ) {
    return { success: true, message: "Room dissolved", roomDissolved: true };
  }

  // (7) 读侧：presence、消息、checkInDue。
  const presenceCutoff = new Date(now.getTime() - PRESENCE_TIMEOUT_MS);
  const [presence, messages, checkInDue] = await Promise.all([
    repoGetPresence({ roomId, cutoff: presenceCutoff }),
    repoGetMessagesAfter({ roomId, lastMessageId: input.lastMessageId, take: MESSAGES_TAKE }),
    computeCheckInDue({ roomId, userId, schedule: room.schedule, membership, now }),
  ]);

  log.debug("Sync completed", {
    roomId,
    userId,
    presenceCount: presence.length,
    messageCount: messages.length,
    hasCheckInDue: checkInDue !== null,
  });

  return {
    success: true,
    message: "Synced",
    roomDissolved: false,
    presence,
    messages,
    checkInDue: checkInDue ?? undefined,
    serverTime: now,
  };
}

/** 为调用者计算 checkInDue slot（若有）：一个在宽限窗口内结束、调用者在场、
 * 无 CheckIn 的 slot。 */
async function computeCheckInDue(opts: {
  roomId: string;
  userId: string;
  schedule: unknown;
  membership: { joinedAt: Date; leftAt: Date | null };
  now: Date;
}): Promise<CheckInDue | null> {
  const schedule = parseSchedule(opts.schedule);
  if (schedule.length === 0) return null;
  const slot = findSlotEndingInWindow(schedule, opts.now, CHECKIN_WINDOW_MS);
  if (!slot) return null;
  if (!isUserPresentDuringSlot(opts.membership, slot)) return null;
  return repoFindCheckInDue({
    roomId: opts.roomId,
    userId: opts.userId,
    slotStart: slot.start,
    slotEnd: slot.end,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// serviceSendMessage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 发送聊天消息。仅成员可用。`content` 在 action 层校验到 MESSAGE_MAX_LEN；本函数
 * 防御性地再检查该边界（纵深防御 —— 永远不信调用者），并守卫成员关系 +
 * 房间未解散。
 */
export async function serviceSendMessage(input: {
  roomId: string;
  userId: string;
  content: string;
}): Promise<ServiceSendMessageOutput> {
  if (input.content.length > MESSAGE_MAX_LEN) {
    throw new ExpectedError(`Message exceeds ${MESSAGE_MAX_LEN} characters`);
  }
  if (input.content.trim().length === 0) {
    throw new ExpectedError("Message cannot be empty");
  }

  const room = await repoGetRoomForSync({ roomId: input.roomId });
  if (!room || room.dissolvedAt !== null) {
    throw new ExpectedError("Room not found or dissolved");
  }

  const membership = await repoGetCallerOpenMembership({
    roomId: input.roomId,
    userId: input.userId,
  });
  if (!membership) {
    throw new ExpectedError("You are not a member of this room");
  }

  const messageId = await repoCreateMessage({
    roomId: input.roomId,
    userId: input.userId,
    content: input.content,
  });
  log.info("Message sent", { roomId: input.roomId, userId: input.userId, messageId });
  return { success: true, message: "Message sent", messageId };
}

// 为下游 T22/T23 调用者 + action 层再导出纯 helper。
export { parseSchedule, type ScheduleSlot };
