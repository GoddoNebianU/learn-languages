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
 * Room metadata + the caller's membership/ownership flags. Callable directly
 * from the room Server Component (no client round-trip). @public: the room
 * route itself enforces login; this returns room name/description (already
 * lobby-visible) and only the caller's own membership flag, so it skips the
 * in-function auth check (mirrors getActiveRooms in room-action.ts).
 */
// @public
export async function getRoomView(input: {
  roomId: string;
  userId: string;
}): Promise<ActionOutputGetRoomView> {
  return withActionErrorHandling(() => serviceGetRoomView(input), "Failed to load room");
}

/**
 * Recent CheckIns for the Statistics tab. @public: the room route ensures the
 * caller is a member before rendering, so this needs no in-function guard.
 */
// @public
export async function getRoomStats(input: { roomId: string }): Promise<ActionOutputGetRoomStats> {
  return withActionErrorHandling(
    () => serviceGetRoomStats({ roomId: input.roomId }),
    "Failed to load room stats"
  );
}
