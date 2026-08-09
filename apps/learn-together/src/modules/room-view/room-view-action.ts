import { withActionErrorHandling } from "@/lib/action-result";
import {
  serviceGetRoomView,
  serviceGetRoomStats,
  type ServiceOutputGetRoomView,
  type ServiceOutputGetRoomStats,
} from "./room-view-service";

export type ActionOutputGetRoomView = ServiceOutputGetRoomView;
export type ActionOutputGetRoomStats = ServiceOutputGetRoomStats;

/**
 * 房间元信息 + 调用者的成员/所有权标志。可直接从房间 Server Component 调用
 *（无客户端往返）。@public：房间路由自身已强制登录；它返回房间名/描述（大厅
 * 已可见）和仅调用者自己的成员标志，因此跳过函数内 auth 检查（镜像
 * room-action.ts 的 getActiveRooms）。
 */
// @public
export async function getRoomView(input: {
  roomId: string;
  userId: string;
}): Promise<ActionOutputGetRoomView> {
  return withActionErrorHandling(() => serviceGetRoomView(input), "Failed to load room");
}

/**
 * 统计 tab 用的近期 CheckIn。@public：房间路由在渲染前已确保调用者是成员，
 * 所以这里不需要函数内守卫。
 */
// @public
export async function getRoomStats(input: { roomId: string }): Promise<ActionOutputGetRoomStats> {
  return withActionErrorHandling(
    () => serviceGetRoomStats({ roomId: input.roomId }),
    "Failed to load room stats"
  );
}
