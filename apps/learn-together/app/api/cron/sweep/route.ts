import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { serverEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { cronSweepAllRooms } from "@/modules/sync/cron-service";

const log = createLogger("cron-sweep-route");

/**
 * 常数时间字符串比较，以避免经时序侧信道泄漏 secret。Node 的
 * `crypto.timingSafeEqual` 要求等长 Buffer，所以先按长度把关（长度本身不是
 * secret —— 预期的 `Bearer <secret>` 长度按部署固定）。
 */
function isAuthHeaderValid(provided: string | null, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(provided ?? "");
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Cron sweep 端点。由 cron sidecar 容器每分钟触发（它发
 * `Authorization: Bearer $CRON_SECRET`）。没有 secret 任何人都能触发昂贵的全库
 * sweep。
 *
 * 不可缺（Metis#2）：唯一为离线用户 slot 写 auto-0、并在无人 sync 时解散房间的
 * 路径。sync action 的懒变体只覆盖持续轮询的用户。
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
