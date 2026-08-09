/**
 * room 模块的 repository 层 DTO + leftReason 字符串常量。
 *
 * leftReason 是普通 String? 列（无 Prisma enum），所以值集中在这里以保持
 * service/repository/agent 调用者一致。
 */

/** 一条 RoomMembership 行为何被关闭。存在 RoomMembership.leftReason 上。 */
export const LEFT_REASON = {
  /** 成员主动调用 leaveRoom。 */
  LEFT: "LEFT",
  /** presence 超时（lastSeenAt 过期）；由 sync 懒清理 / Cron 设置。 */
  TIMEOUT: "TIMEOUT",
  /** 房主解散了房间；所有 open 成员以此原因关闭。 */
  DISSOLVED: "DISSOLVED",
} as const;
export type LeftReason = (typeof LEFT_REASON)[keyof typeof LEFT_REASON];

/** 返回给 service 层的房间形状（普通对象，无 Prisma 耦合）。 */
export type RepoRoom = {
  id: string;
  name: string;
  description: string;
  passwordHash: string | null;
  ownerId: string | null;
  schedule: unknown;
  createdAt: Date;
  dissolvedAt: Date | null;
};

/** 大厅用的活跃房间摘要（getActiveRooms / searchRooms）。 */
export type RepoActiveRoom = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  onlineCount: number;
  createdAt: Date;
};

export type RepoInputCreateRoom = {
  name: string;
  description: string;
  passwordHash: string | null;
  ownerId: string;
};

export type RepoInputGetRoomById = { id: string };

export type RepoInputEnsureOpenMembership = { roomId: string; userId: string };

export type RepoInputLeaveMembership = {
  roomId: string;
  userId: string;
  now: Date;
};

export type RepoInputTransferOwnership = {
  roomId: string;
  targetUserId: string;
};

export type RepoInputDissolveRoom = {
  roomId: string;
  now: Date;
};

export type RepoInputIsOpenMember = {
  roomId: string;
  userId: string;
};

export type RepoInputGetActiveRooms = {
  now: Date;
  presenceCutoff: Date;
  take: number;
};

export type RepoInputSearchActiveRooms = {
  query: string;
  now: Date;
  presenceCutoff: Date;
  take: number;
};
