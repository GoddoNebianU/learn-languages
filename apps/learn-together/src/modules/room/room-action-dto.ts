import z from "zod";
import { generateValidator } from "@/utils/validate";

/** 非空字符串 id（cuid）。存在性由 DB 查询强制。 */
const roomIdSchema = z.string().min(1);

// ── createRoom ──────────────────────────────────────────────────────────────
const schemaActionInputCreateRoom = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  password: z.string().min(1).max(100).optional(),
});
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
export const validateActionInputLeaveRoom = generateValidator(schemaActionInputLeaveRoom);

export type ActionOutputLeaveRoom = { success: boolean; message: string };

// ── dissolveRoom ────────────────────────────────────────────────────────────
const schemaActionInputDissolveRoom = z.object({
  roomId: roomIdSchema,
});
export const validateActionInputDissolveRoom = generateValidator(schemaActionInputDissolveRoom);

export type ActionOutputDissolveRoom = { success: boolean; message: string };

export type ActionRoomSummary = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  onlineCount: number;
  createdAt: Date;
};

export type ActionOutputGetActiveRooms = {
  success: boolean;
  message: string;
  rooms?: ActionRoomSummary[];
};
