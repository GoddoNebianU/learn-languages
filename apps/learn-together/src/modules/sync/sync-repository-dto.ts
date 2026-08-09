/**
 * sync 模块的 repository 层 DTO。
 *
 * sync 模块是一个房间的实时心脏：每个在线成员的客户端约每 3s 调一次 syncRoom，
 * 它 (1) 刷新调用者心跳，(2) 懒清理房间内过期成员，(3) 给调用者过期未填的打卡
 * slot 写 auto-0，(4) 在房间无房主 / 房主超时 / 零在线成员时解散房间，(5) 返回
 * presence、新消息和下一个到期打卡 slot。Cron sweep（app/api/cron/sweep）对全
 * 库重放 (2)+(3)+(4)，使离线用户和废弃房间仍被清理。
 *
 * 所有 Date 类型值都是 UTC 瞬时；我们从不存本地时间。
 */

// 再导出，使 service/repository/cron 调用点用单一 LEFT_REASON 真源。
// room-repository-dto 拥有规范常量；sync 写 TIMEOUT（懒清理 + cron）和
// DISSOLVED（房间解散），因此依赖这些值与 room-repository 写的完全相同。
export { LEFT_REASON, type LeftReason } from "../room/room-repository-dto";

// ─────────────────────────────────────────────────────────────────────────────
// 传入纯领域函数的快照类型（无 Prisma 耦合）
// ─────────────────────────────────────────────────────────────────────────────

/** 解散决策所需的最小房间形状。 */
export type RepoRoomForDissolve = {
  id: string;
  ownerId: string | null;
  dissolvedAt: Date | null;
};

/** presence 重叠和解散检查都需要的最小成员形状。`userId` 可空，因为 User 账号
 * 删除会把 FK SetNull；解散检查匹配 `userId === room.ownerId`，所以 null 用户行
 * 永远不会匹配某个房主。 */
export type RepoMembershipSnapshot = {
  userId: string | null;
  joinedAt: Date;
  lastSeenAt: Date;
  leftAt: Date | null;
};

/** presence 重叠测试（slot 覆盖）使用的成员形状。 */
export type RepoMembershipInterval = {
  joinedAt: Date;
  leftAt: Date | null;
};

/** 返回给客户端的 presence 列表行（反规范化的 User 字段）。 */
export type RepoPresenceUser = {
  userId: string;
  name: string;
  username: string;
  image: string | null;
};

/** 调用者欠的一个打卡 slot（在 sync 负载里以 `checkInDue` 返回）。定义在最
 * 底层 DTO，使 service + action 层共享同一形状而无 import 环。 */
export type CheckInDue = { slotStart: Date; slotEnd: Date };

/** 返回给客户端的聊天消息行（反规范化的发送者字段）。 */
export type RepoChatMessageSummary = {
  id: string;
  userId: string | null;
  content: string;
  createdAt: Date;
  senderName: string;
  senderUsername: string;
  senderImage: string | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// Repo 输入类型
// ─────────────────────────────────────────────────────────────────────────────

export type RepoInputHeartbeat = {
  roomId: string;
  userId: string;
  now: Date;
};

export type RepoInputSweepStale = {
  roomId: string;
  now: Date;
  timeoutMs: number;
};

export type RepoInputAutoZero = {
  roomId: string;
  userId: string;
  /** 调用者当前 OPEN 成员的区间（joinedAt..null）。 */
  membership: RepoMembershipInterval;
  /** Room.schedule —— { startMin, endMin } 数组。 */
  schedule: unknown;
  now: Date;
};

export type RepoInputDissolveIfStale = {
  roomId: string;
  now: Date;
  timeoutMs: number;
};

export type RepoInputGetPresence = {
  roomId: string;
  cutoff: Date;
};

export type RepoInputGetMessagesAfter = {
  roomId: string;
  /** 客户端有的最后一条消息 id；null/空 → 最新 50 条。 */
  lastMessageId: string | null;
  take: number;
};

export type RepoInputFindCheckInDue = {
  roomId: string;
  userId: string;
  /** 要检查的 slot 的具体 Date 边界（来自 computeSlotBoundaries）。 */
  slotStart: Date;
  slotEnd: Date;
};

export type RepoInputCreateMessage = {
  roomId: string;
  userId: string;
  content: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Cron 输入
// ─────────────────────────────────────────────────────────────────────────────

export type RepoInputCronSweepAllRooms = {
  now: Date;
  timeoutMs: number;
  /** "近期修改的成员"扫描窗口的上界（距 now 往前的 ms）。 */
  membershipRecencyMs: number;
};
