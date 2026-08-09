/**
 * room-view 的 service —— 在 repository 之上的薄编排。这里没有领域规则要执行
 *（与 room/sync 不同）：本模块对房间页是纯透传读。作为独立层保留以与 room/sync
 * 对齐，使页面始终调 action，绝不直接调 repo。
 *
 * 返回完整 action-result 信封（{success, message, …}），使 action 包装器
 *（withActionErrorHandling）能在 ExpectedError 时短路到失败结果而无形状不匹配
 *（镜像 room-service）。
 */

import { repoGetRoomStats, repoGetRoomView } from "./room-view-repository";
import type { RoomStats, RoomView } from "./room-view-dto";

/** 统计快照返回的 CheckIn 上限（最新在前）。 */
const STATS_TAKE = 100;

export type ServiceOutputGetRoomView = {
  success: boolean;
  message: string;
  view?: RoomView;
};

export type ServiceOutputGetRoomStats = {
  success: boolean;
  message: string;
  stats?: RoomStats;
};

export async function serviceGetRoomView(input: {
  roomId: string;
  userId: string;
}): Promise<ServiceOutputGetRoomView> {
  const view = await repoGetRoomView(input);
  return {
    success: true,
    message: view ? "Room loaded" : "Room not found",
    view: view ?? undefined,
  };
}

export async function serviceGetRoomStats(input: {
  roomId: string;
}): Promise<ServiceOutputGetRoomStats> {
  const stats = await repoGetRoomStats({ roomId: input.roomId, take: STATS_TAKE });
  return { success: true, message: "Room stats loaded", stats };
}
