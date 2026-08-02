import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { serverEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { cronSweepAllRooms } from "@/modules/sync/cron-service";

const log = createLogger("cron-sweep-route");

/**
 * Constant-time string comparison to avoid leaking the secret via timing
 * side-channels. Node's `crypto.timingSafeEqual` requires equal-length
 * Buffers, so we gate on length first (length itself is not secret — the
 * expected `Bearer <secret>` length is fixed per deployment).
 */
function isAuthHeaderValid(provided: string | null, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(provided ?? "");
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Cron sweep endpoint. Triggered by the cron sidecar container every minute
 * (it sends `Authorization: Bearer $CRON_SECRET`). Without the secret anyone
 * could trigger costly full-DB sweeps.
 *
 * Non-optional (Metis#2): the only path that auto-zeros offline users' slots
 * and dissolves rooms when nobody is syncing. The sync action's lazy variants
 * only cover users who keep polling.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const provided = req.headers.get("authorization");
  const secret = serverEnv.CRON_SECRET;
  if (!secret) {
    log.error("CRON_SECRET not configured — refusing to run sweep");
    return NextResponse.json({ error: "Cron secret not configured" }, { status: 503 });
  }
  if (!isAuthHeaderValid(provided, secret)) {
    log.warn("Cron sweep unauthorized", { hasHeader: provided !== null });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = await cronSweepAllRooms();
    return NextResponse.json({ ok: true, stats });
  } catch (e) {
    log.error("Cron sweep failed", { error: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "Sweep failed" }, { status: 500 });
  }
}
