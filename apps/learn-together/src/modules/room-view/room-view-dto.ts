/**
 * room-view 模块的 DTO —— 房间 PAGE 需要的只读数据（房间元信息、成员/所有权
 * 标志、CheckIn 统计快照）。
 *
 * room-view 有意是独立于 room/sync 的模块（T19/T21）：它只读不写，并为页面渲染
 * 连接 Room + RoomMembership + CheckIn + User —— 这个关注点 room 和 sync 都不
 * 拥有。在这里加读查询使 T19/T21 模块保持不动（"只调"）。
 */

import type { ScheduleSlot } from "@/modules/sync/sync-service-dto";

/** 房间元信息 + 调用者与它的关系（是成员？房主？）。 */
export type RoomView = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  /** 解析后的每日 schedule 窗口（分钟偏移）。未设时为空。 */
  schedule: ScheduleSlot[];
  createdAt: Date;
  dissolvedAt: Date | null;
  /** 当且仅当调用者当前有 OPEN 成员（leftAt 为 null）时为 true。 */
  isMember: boolean;
  /** 当且仅当调用者是房主时为 true。 */
  isOwner: boolean;
};

/** 一条 CheckIn 行及其（反规范化的）发送者字段，用于统计。 */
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

/** 统计 tab 用的某时刻统计快照。 */
export type RoomStats = {
  /** 最近的 CheckIn（封顶）—— 最新在前。 */
  checkIns: RoomStatsCheckIn[];
  totalCheckIns: number;
};

export type RepoInputGetRoomView = { roomId: string; userId: string };
export type RepoInputGetRoomStats = { roomId: string; take: number };
