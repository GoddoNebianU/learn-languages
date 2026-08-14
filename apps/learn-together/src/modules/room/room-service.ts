import { createLogger } from "@/lib/logger";
import { ExpectedError } from "@/lib/errors";
import { PRESENCE_TIMEOUT_MS, ROOM_LIST_TAKE, ROOM_SEARCH_TAKE } from "@/config/app";
import {
  repoCreateRoomWithOwnerMembership,
  repoGetRoomById,
  repoEnsureOpenMembership,
  repoLeaveMembership,
  repoTransferOwnership,
  repoDissolveRoom,
  repoIsOpenMember,
  repoGetActiveRooms,
  repoSearchActiveRooms,
} from "./room-repository";
import type { RepoRoom } from "./room-repository-dto";
import {
  canCallerLeaveRoom,
  hashPassword,
  verifyPassword,
  type ServiceInputCreateRoom,
  type ServiceOutputCreateRoom,
  type ServiceInputJoinRoom,
  type ServiceOutputJoinRoom,
  type ServiceInputLeaveRoom,
  type ServiceOutputLeaveRoom,
  type ServiceInputTransferOwnership,
  type ServiceOutputTransferOwnership,
  type ServiceInputDissolveRoom,
  type ServiceOutputDissolveRoom,
  type ServiceInputSearchRooms,
  type ServiceOutputSearchRooms,
  type ServiceOutputGetActiveRooms,
} from "./room-service-dto";

const log = createLogger("room-service");

/** 加载房间或抛 ExpectedError。已解散的房间视为已不存在。 */
async function loadLiveRoom(roomId: string): Promise<RepoRoom> {
  const room = await repoGetRoomById({ id: roomId });
  if (!room) {
    throw new ExpectedError("Room not found");
  }
  if (room.dissolvedAt !== null) {
    throw new ExpectedError("Room has been dissolved");
  }
  return room;
}

export async function serviceCreateRoom(
  input: ServiceInputCreateRoom
): Promise<ServiceOutputCreateRoom> {
  log.info("Creating room", { ownerId: input.ownerId, name: input.name });
  const passwordHash = await hashPassword(input.password);
  const roomId = await repoCreateRoomWithOwnerMembership({
    name: input.name,
    description: input.description,
    passwordHash,
    ownerId: input.ownerId,
  });
  log.info("Room created", { roomId, ownerId: input.ownerId });
  return { success: true, message: "Room created", roomId };
}

export async function serviceJoinRoom(input: ServiceInputJoinRoom): Promise<ServiceOutputJoinRoom> {
  const room = await loadLiveRoom(input.roomId);
  if (room.passwordHash) {
    const ok = await verifyPassword(input.password, room.passwordHash);
    if (!ok) {
      throw new ExpectedError("Incorrect password");
    }
  }
  await repoEnsureOpenMembership({ roomId: input.roomId, userId: input.userId });
  log.info("Joined room", { roomId: input.roomId, userId: input.userId });
  return { success: true, message: "Joined room", roomId: input.roomId };
}

export async function serviceLeaveRoom(
  input: ServiceInputLeaveRoom
): Promise<ServiceOutputLeaveRoom> {
  const room = await loadLiveRoom(input.roomId);
  const eligibility = canCallerLeaveRoom(room, input.userId);
  if (!eligibility.allowed) {
    throw new ExpectedError(eligibility.reason);
  }
  const closed = await repoLeaveMembership({
    roomId: input.roomId,
    userId: input.userId,
    now: new Date(),
  });
  if (closed === 0) {
    throw new ExpectedError("You are not a member of this room");
  }
  log.info("Left room", { roomId: input.roomId, userId: input.userId });
  return { success: true, message: "Left room" };
}

export async function serviceTransferOwnership(
  input: ServiceInputTransferOwnership
): Promise<ServiceOutputTransferOwnership> {
  const room = await loadLiveRoom(input.roomId);
  if (room.ownerId !== input.callerId) {
    throw new ExpectedError("Only the owner can transfer ownership");
  }
  if (input.targetUserId === input.callerId) {
    throw new ExpectedError("Cannot transfer ownership to yourself");
  }
  const isOpenMember = await repoIsOpenMember({
    roomId: input.roomId,
    userId: input.targetUserId,
  });
  if (!isOpenMember) {
    throw new ExpectedError("Target user is not a current member of this room");
  }
  await repoTransferOwnership({ roomId: input.roomId, targetUserId: input.targetUserId });
  log.info("Ownership transferred", {
    roomId: input.roomId,
    from: input.callerId,
    to: input.targetUserId,
  });
  return { success: true, message: "Ownership transferred" };
}

export async function serviceDissolveRoom(
  input: ServiceInputDissolveRoom
): Promise<ServiceOutputDissolveRoom> {
  const room = await loadLiveRoom(input.roomId);
  if (room.ownerId !== input.callerId) {
    throw new ExpectedError("Only the owner can dissolve the room");
  }
  await repoDissolveRoom({ roomId: input.roomId, now: new Date() });
  log.info("Room dissolved", { roomId: input.roomId, callerId: input.callerId });
  return { success: true, message: "Room dissolved" };
}

export async function serviceSearchRooms(
  input: ServiceInputSearchRooms
): Promise<ServiceOutputSearchRooms> {
  const now = new Date();
  const presenceCutoff = new Date(now.getTime() - PRESENCE_TIMEOUT_MS);
  const rooms = await repoSearchActiveRooms({
    query: input.query,
    now,
    presenceCutoff,
    take: ROOM_SEARCH_TAKE,
  });
  return { success: true, message: "Search completed", rooms };
}

export async function serviceGetActiveRooms(): Promise<ServiceOutputGetActiveRooms> {
  const now = new Date();
  const presenceCutoff = new Date(now.getTime() - PRESENCE_TIMEOUT_MS);
  const rooms = await repoGetActiveRooms({ now, presenceCutoff, take: ROOM_LIST_TAKE });
  return { success: true, message: "Active rooms retrieved", rooms };
}
