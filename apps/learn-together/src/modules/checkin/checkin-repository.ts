import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { Prisma } from "../../../generated/prisma/client";

const log = createLogger("checkin-repository");

/** Prisma throws P2002 on a unique-constraint violation. The auto-0 create
 * (T21 sync + Cron) + this submit create can race at the slotEnd/now boundary
 * (Metis#6); the @@unique[roomId, userId, slotStart] constraint makes the
 * loser hit P2002, which we treat as an idempotent no-op (first writer wins). */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ─────────────────────────────────────────────────────────────────────────────
// Room / membership reads (checkin-specific minimal shapes)
// ─────────────────────────────────────────────────────────────────────────────

export type RepoRoomForCheckIn = {
  id: string;
  dissolvedAt: Date | null;
  schedule: unknown;
};

export async function repoGetRoomForCheckIn(opts: {
  roomId: string;
}): Promise<RepoRoomForCheckIn | null> {
  return prisma.room.findUnique({
    where: { id: opts.roomId },
    select: { id: true, dissolvedAt: true, schedule: true },
  });
}

/** Caller's currently-open membership (leftAt null) or null. Used for the
 * presence-during-slot interval overlap test (Metis#6 — server-side). */
export async function repoGetCallerOpenMembershipForCheckIn(opts: {
  roomId: string;
  userId: string;
}): Promise<{ joinedAt: Date; leftAt: null } | null> {
  const m = await prisma.roomMembership.findFirst({
    where: { roomId: opts.roomId, userId: opts.userId, leftAt: null },
    select: { joinedAt: true, leftAt: true },
  });
  if (!m || m.leftAt !== null) return null;
  return { joinedAt: m.joinedAt, leftAt: null };
}

// ─────────────────────────────────────────────────────────────────────────────
// Create CheckIn (idempotent)
// ─────────────────────────────────────────────────────────────────────────────

export type RepoCreateCheckInInput = {
  roomId: string;
  userId: string;
  slotStart: Date;
  slotEnd: Date;
  rating: number;
  note: string | null;
};

/** Create a CheckIn row. Idempotent via P2002 catch: if a row already exists
 * for (roomId, userId, slotStart) — a concurrent auto-0 (T21 sync/Cron) or a
 * client double-submit — the loser no-ops and we return `created: false`.
 * First writer wins, so a user's explicit self-rating is preserved over a
 * racing auto-0 (the user's submit timestamp typically precedes the
 * CHECKIN_WINDOW_MS expiry that would trigger auto-0). */
export async function repoCreateCheckIn(
  input: RepoCreateCheckInInput
): Promise<{ created: boolean }> {
  try {
    await prisma.checkIn.create({
      data: {
        roomId: input.roomId,
        userId: input.userId,
        slotStart: input.slotStart,
        slotEnd: input.slotEnd,
        rating: input.rating,
        note: input.note,
      },
    });
    return { created: true };
  } catch (e) {
    if (isUniqueViolation(e)) {
      log.debug("CheckIn already exists (idempotent no-op)", {
        roomId: input.roomId,
        userId: input.userId,
        slotStart: input.slotStart,
      });
      return { created: false };
    }
    throw e;
  }
}
