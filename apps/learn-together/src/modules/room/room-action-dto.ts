import z from "zod";
import { generateValidator } from "@/utils/validate";

/** A non-empty string id (cuid). Existence is enforced by the DB lookup. */
const roomIdSchema = z.string().min(1);
const userIdSchema = z.string().min(1);

// ── createRoom ──────────────────────────────────────────────────────────────
const schemaActionInputCreateRoom = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  password: z.string().min(1).max(100).optional(),
});
export type ActionInputCreateRoom = z.infer<typeof schemaActionInputCreateRoom>;
export const validateActionInputCreateRoom = generateValidator(schemaActionInputCreateRoom);

export type ActionOutputCreateRoom = {
  success: boolean;
  message: string;
  roomId?: string;
};

// ── joinRoom ────────────────────────────────────────────────────────────────
const schemaActionInputJoinRoom = z.object({
  roomId: roomIdSchema,
  password: z.string().min(1).max(100).optional(),
});
export type ActionInputJoinRoom = z.infer<typeof schemaActionInputJoinRoom>;
export const validateActionInputJoinRoom = generateValidator(schemaActionInputJoinRoom);

export type ActionOutputJoinRoom = {
  success: boolean;
  message: string;
  roomId?: string;
};

// ── leaveRoom ───────────────────────────────────────────────────────────────
const schemaActionInputLeaveRoom = z.object({
  roomId: roomIdSchema,
});
export type ActionInputLeaveRoom = z.infer<typeof schemaActionInputLeaveRoom>;
export const validateActionInputLeaveRoom = generateValidator(schemaActionInputLeaveRoom);

export type ActionOutputLeaveRoom = { success: boolean; message: string };

// ── transferOwnership ───────────────────────────────────────────────────────
const schemaActionInputTransferOwnership = z.object({
  roomId: roomIdSchema,
  targetUserId: userIdSchema,
});
export type ActionInputTransferOwnership = z.infer<typeof schemaActionInputTransferOwnership>;
export const validateActionInputTransferOwnership = generateValidator(
  schemaActionInputTransferOwnership
);

export type ActionOutputTransferOwnership = { success: boolean; message: string };

// ── dissolveRoom ────────────────────────────────────────────────────────────
const schemaActionInputDissolveRoom = z.object({
  roomId: roomIdSchema,
});
export type ActionInputDissolveRoom = z.infer<typeof schemaActionInputDissolveRoom>;
export const validateActionInputDissolveRoom = generateValidator(schemaActionInputDissolveRoom);

export type ActionOutputDissolveRoom = { success: boolean; message: string };

// ── searchRooms ─────────────────────────────────────────────────────────────
const schemaActionInputSearchRooms = z.object({
  query: z.string().min(1).max(200),
});
export type ActionInputSearchRooms = z.infer<typeof schemaActionInputSearchRooms>;
export const validateActionInputSearchRooms = generateValidator(schemaActionInputSearchRooms);

export type ActionRoomSummary = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  onlineCount: number;
  createdAt: Date;
};

export type ActionOutputSearchRooms = {
  success: boolean;
  message: string;
  rooms?: ActionRoomSummary[];
};

export type ActionOutputGetActiveRooms = {
  success: boolean;
  message: string;
  rooms?: ActionRoomSummary[];
};
