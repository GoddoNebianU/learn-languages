/**
 * Service-layer DTOs for the room module + the PURE, side-effect-free domain
 * functions that are unit-tested directly (validateSchedule, password hash/
 * verify, owner-leave eligibility).
 *
 * Pure functions live here (not in room-service.ts) so vitest can exercise them
 * without touching the DB, auth, or env — they import only bcryptjs and the
 * pure constants from @/config/app. Nothing here may import db/auth/env.
 */
import bcrypt from "bcryptjs";
import { SLOT_MINUTES, ROOM_PASSWORD_ROUNDS } from "@/config/app";
import type { RepoRoom } from "./room-repository-dto";

/** Minutes in a day — upper bound for a slot's minute offset (inclusive). */
const MINUTES_PER_DAY = 1440;

// ─────────────────────────────────────────────────────────────────────────────
// Schedule validation (pure)
// ─────────────────────────────────────────────────────────────────────────────

export type ScheduleSlot = { startMin: number; endMin: number };

export type ScheduleValidation = { valid: true } | { valid: false; reason: string };

/**
 * Validate a room schedule: an array of `{ startMin, endMin }` slots expressed
 * as minute offsets from 00:00. Each slot must satisfy:
 *   - 0 ≤ startMin, endMin ≤ 1440
 *   - startMin < endMin
 *   - both endpoints aligned to a :00/:30 boundary (a multiple of SLOT_MINUTES)
 *
 * Used by the Settings tab (T22, owner edits schedule). Kept pure so it can be
 * unit-tested and reused server-side without a DB round-trip.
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
// Password hashing (pure crypto)
// ─────────────────────────────────────────────────────────────────────────────

/** Hash a plaintext room password with bcrypt. Returns null for empty input. */
export async function hashPassword(plaintext: string | null | undefined): Promise<string | null> {
  if (!plaintext) return null;
  return bcrypt.hash(plaintext, ROOM_PASSWORD_ROUNDS);
}

/**
 * Verify a plaintext password against a stored hash. Returns false for a room
 * with no password (passwordHash null) — a null hash means "no password gate",
 * handled by the caller, not here.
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
// Lifecycle eligibility (pure)
// ─────────────────────────────────────────────────────────────────────────────

export type LeaveEligibility = { allowed: true } | { allowed: false; reason: string };

/**
 * A room owner cannot leave directly — they must first transfer ownership or
 * dissolve the room. This pure guard lets the rule be unit-tested without a DB.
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
// Service I/O types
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
