import { NextResponse, type NextRequest } from "next/server";
import { createLogger } from "@/lib/logger";
import { cronSweepAllRooms } from "@/modules/sync/cron-service";

const log = createLogger("cron-sweep-route");

/**
 * Vercel Cron sweep endpoint. Scheduled in vercel.json as `* * * * *` (every
 * minute). Guards on `Authorization: Bearer $CRON_SECRET` — Vercel Cron sends
 * this header automatically; without the secret anyone could trigger costly
 * full-DB sweeps.
 *
 * Non-optional (Metis#2): the only path that auto-zeros offline users' slots
 * and dissolves rooms when nobody is syncing. The sync action's lazy variants
 * only cover users who keep polling.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const provided = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    log.error("CRON_SECRET not configured — refusing to run sweep");
    return NextResponse.json({ error: "Cron secret not configured" }, { status: 503 });
  }
  if (provided !== `Bearer ${secret}`) {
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
