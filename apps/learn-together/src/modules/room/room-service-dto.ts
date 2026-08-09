/**
 * room 模块的 service 层 DTO + 纯的、无副作用的领域函数（被直接单测：
 * validateSchedule、密码 hash/校验、房主退出资格）。
 *
 * 纯函数放在这里（而非 room-service.ts），使 vitest 能在不碰 DB、auth 或 env
 * 的情况下运行它们 —— 它们只 import bcryptjs 和 @/config/app 的纯常量。这里的
 * 任何东西都不得 import db/auth/env。
 */
import bcrypt from "bcryptjs";
import { SLOT_MINUTES, ROOM_PASSWORD_ROUNDS } from "@/config/app";
import type { RepoRoom } from "./room-repository-dto";

/** 一天的分钟数 —— slot 分钟偏移的上界（含）。 */
const MINUTES_PER_DAY = 1440;

// ─────────────────────────────────────────────────────────────────────────────
// schedule 校验（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

export type ScheduleSlot = { startMin: number; endMin: number };

export type ScheduleValidation = { valid: true } | { valid: false; reason: string };

/**
 * 校验房间 schedule：一个 `{ startMin, endMin }` slot 数组，以距 00:00 的分钟
 * 偏移表示。每个 slot 必须满足：
 *   - 0 ≤ startMin, endMin ≤ 1440
 *   - startMin < endMin
 *   - 两端都对齐到 :00/:30 边界（SLOT_MINUTES 的整数倍）
 *
 * 由 Settings tab 使用（T22，房主编辑 schedule）。保持纯函数以便可单测并在
 * 服务端无 DB 往返地复用。
 */
export function validateSchedule(
  slots: unknown,
  slotMinutes: number = SLOT_MINUTES
): ScheduleValidation {
  if (!Array.isArray(slots)) {
    return { valid: false, reason: "Schedule must be an array of slots" };
  }
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (
      typeof slot !== "object" ||
      slot === null ||
      typeof (slot as ScheduleSlot).startMin !== "number" ||
      typeof (slot as ScheduleSlot).endMin !== "number" ||
      !Number.isInteger((slot as ScheduleSlot).startMin) ||
      !Number.isInteger((slot as ScheduleSlot).endMin)
    ) {
      return { valid: false, reason: `Slot ${i}: startMin and endMin must be integers` };
    }
    const { startMin, endMin } = slot as ScheduleSlot;
    if (startMin < 0 || endMin < 0 || startMin > MINUTES_PER_DAY || endMin > MINUTES_PER_DAY) {
      return {
        valid: false,
        reason: `Slot ${i}: bounds must be within 0..${MINUTES_PER_DAY}`,
      };
    }
    if (startMin >= endMin) {
      return { valid: false, reason: `Slot ${i}: startMin must be less than endMin` };
    }
    if (startMin % slotMinutes !== 0 || endMin % slotMinutes !== 0) {
      return {
        valid: false,
        reason: `Slot ${i}: endpoints must align to :00/:30 (multiple of ${slotMinutes})`,
      };
    }
  }
  return { valid: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// 密码 hash（纯密码学）
// ─────────────────────────────────────────────────────────────────────────────

/** 用 bcrypt hash 明文房间密码。空输入返回 null。 */
export async function hashPassword(plaintext: string | null | undefined): Promise<string | null> {
  if (!plaintext) return null;
  return bcrypt.hash(plaintext, ROOM_PASSWORD_ROUNDS);
}

/**
 * 用存储的 hash 校验明文密码。无密码房间（passwordHash 为 null）返回 false ——
 * null hash 意为"无密码门"，由调用者处理，不在这里。
 */
export async function verifyPassword(
  plaintext: string | null | undefined,
  hash: string | null | undefined
): Promise<boolean> {
  if (!hash) return false;
  if (!plaintext) return false;
  return bcrypt.compare(plaintext, hash);
}

// ─────────────────────────────────────────────────────────────────────────────
// 生命周期资格（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

export type LeaveEligibility = { allowed: true } | { allowed: false; reason: string };

/**
 * 房主不能直接退出 —— 必须先移交所有权或解散房间。这个纯守卫使该规则无需 DB
 * 即可单测。
 */
export function canCallerLeaveRoom(
  room: { ownerId: string | null },
  callerUserId: string
): LeaveEligibility {
  if (room.ownerId === callerUserId) {
    return {
      allowed: false,
      reason: "Owner must transfer ownership or dissolve the room before leaving",
    };
  }
  return { allowed: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Service I/O 类型
// ─────────────────────────────────────────────────────────────────────────────

export type ServiceRoom = RepoRoom;

export type ServiceActiveRoom = {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  onlineCount: number;
  createdAt: Date;
};

export type ServiceInputCreateRoom = {
  name: string;
  description: string;
  password: string | null;
  ownerId: string;
};

export type ServiceOutputCreateRoom = { success: boolean; message: string; roomId?: string };

export type ServiceInputJoinRoom = {
  roomId: string;
  userId: string;
  password: string | null;
};

export type ServiceOutputJoinRoom = { success: boolean; message: string; roomId?: string };

export type ServiceInputLeaveRoom = { roomId: string; userId: string };

export type ServiceOutputLeaveRoom = { success: boolean; message: string };

export type ServiceInputTransferOwnership = {
  roomId: string;
  callerId: string;
  targetUserId: string;
};

export type ServiceOutputTransferOwnership = { success: boolean; message: string };

export type ServiceInputDissolveRoom = { roomId: string; callerId: string };

export type ServiceOutputDissolveRoom = { success: boolean; message: string };

export type ServiceInputSearchRooms = { query: string };

export type ServiceOutputSearchRooms = {
  success: boolean;
  message: string;
  rooms?: ServiceActiveRoom[];
};

export type ServiceOutputGetActiveRooms = {
  success: boolean;
  message: string;
  rooms?: ServiceActiveRoom[];
};
