"use server";

import { requireUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT, withActionErrorHandling } from "@/lib/action-result";
import {
  serviceCreateRoom,
  serviceJoinRoom,
  serviceLeaveRoom,
  serviceTransferOwnership,
  serviceDissolveRoom,
  serviceSearchRooms,
  serviceGetActiveRooms,
} from "./room-service";
import {
  validateActionInputCreateRoom,
  validateActionInputJoinRoom,
  validateActionInputLeaveRoom,
  validateActionInputTransferOwnership,
  validateActionInputDissolveRoom,
  validateActionInputSearchRooms,
  ActionOutputCreateRoom,
  ActionOutputJoinRoom,
  ActionOutputLeaveRoom,
  ActionOutputTransferOwnership,
  ActionOutputDissolveRoom,
  ActionOutputSearchRooms,
  ActionOutputGetActiveRooms,
} from "./room-action-dto";

export async function createRoom(input: unknown): Promise<ActionOutputCreateRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputCreateRoom(input);
    return serviceCreateRoom({
      name: validated.name,
      description: validated.description ?? "",
      password: validated.password ?? null,
      ownerId: userId,
    });
  }, "Failed to create room");
}

export async function joinRoom(input: unknown): Promise<ActionOutputJoinRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputJoinRoom(input);
    return serviceJoinRoom({
      roomId: validated.roomId,
      userId,
      password: validated.password ?? null,
    });
  }, "Failed to join room");
}

export async function leaveRoom(input: unknown): Promise<ActionOutputLeaveRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputLeaveRoom(input);
    return serviceLeaveRoom({ roomId: validated.roomId, userId });
  }, "Failed to leave room");
}

export async function transferOwnership(input: unknown): Promise<ActionOutputTransferOwnership> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputTransferOwnership(input);
    return serviceTransferOwnership({
      roomId: validated.roomId,
      callerId: userId,
      targetUserId: validated.targetUserId,
    });
  }, "Failed to transfer ownership");
}

export async function dissolveRoom(input: unknown): Promise<ActionOutputDissolveRoom> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  const userId = auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputDissolveRoom(input);
    return serviceDissolveRoom({ roomId: validated.roomId, callerId: userId });
  }, "Failed to dissolve room");
}

export async function searchRooms(input: unknown): Promise<ActionOutputSearchRooms> {
  const auth = await requireUserId();
  if (typeof auth !== "string") return auth;
  return withActionErrorHandling(async () => {
    const validated = validateActionInputSearchRooms(input);
    return serviceSearchRooms({ query: validated.query });
  }, "Failed to search rooms");
}

/**
 * Active rooms for the lobby, callable directly from a Server Component (no
 * client round-trip). @public: the lobby route itself enforces login (T18
 * guard); this returns only non-sensitive summary data (name/desc/online count)
 * and so skips the in-function auth check.
 */
// @public
export async function getActiveRooms(): Promise<ActionOutputGetActiveRooms> {
  return withActionErrorHandling(async () => {
    return serviceGetActiveRooms();
  }, "Failed to load rooms");
}
