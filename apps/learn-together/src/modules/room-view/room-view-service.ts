/**
 * Service for room-view — thin orchestration over the repository. No domain
 * rules to enforce here (unlike room/sync): this module is pure read-through
 * for the room page. Kept as its own layer for parity with room/sync so the
 * page always calls actions, never the repo directly.
 *
 * Returns the full action-result envelope ({success, message, …}) so the
 * action wrapper (withActionErrorHandling) can short-circuit to a failure
 * result on ExpectedError without a shape mismatch (mirrors room-service).
 */

import { repoGetRoomStats, repoGetRoomView } from "./room-view-repository";
import type { RoomStats, RoomView } from "./room-view-dto";

/** Cap on CheckIns returned for the stats snapshot (newest first). */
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
