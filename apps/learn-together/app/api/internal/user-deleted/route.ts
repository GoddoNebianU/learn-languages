import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import z from "zod";
import { serverEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { prisma } from "@/lib/db";

const log = createLogger("user-deleted-route");

/**
 * 常数时间字符串比较，以避免经时序侧信道泄漏 secret（与 cron sweep 路由同一
 * 模式）。Node 的 `crypto.timingSafeEqual` 要求等长 Buffer，所以先按长度把关
 * （长度本身不是 secret —— 预期的 `Bearer <secret>` 长度按部署固定）。
 */
function isAuthHeaderValid(provided: string | null, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(provided ?? "");
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const bodySchema = z.object({
  userId: z.string().min(1),
});

/**
 * 用户删除回调（内部端点）。learn-everything 宿主删除用户账号后通知本服务，
 * 匿名化该用户在业务库（lernu_together）的残留行 —— 业务表的 `userId`/`ownerId`
 * 是跨库普通字符串列（无 FK，见 prisma/schema.prisma 头注释），宿主的 ON DELETE
 * 无法触达这里，必须显式回调。
 *
 * 守卫：`Authorization: Bearer $CRON_SECRET`（复用 cron sidecar 与本 app 已共享
 * 的 secret；宿主发通知时须以同值签名）。
 *
 * 清理语义（与 sync 解散逻辑衔接）：
 *   - `Room.ownerId` → null：房间变无主，由后续 sync/cron 解散（置 null 不自身
 *     解散房间，见「关键业务规则 · 删除语义」）。
 *   - 删 `RoomMembership`：该用户不再出现在任何 presence/成员列表。
 *   - `ChatMessage.userId` → null：消息保留（历史可读），发送者匿名为已删除用户。
 *   - 删 `CheckIn`：该用户的打卡记录随之移除。
 *
 * 幂等：所有写入是 `updateMany`/`deleteMany`，无匹配行时是 no-op —— 宿主重试
 * 同一 userId 不会报错。
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const provided = req.headers.get("authorization");
  const secret = serverEnv.CRON_SECRET;
  if (!secret) {
    log.error("CRON_SECRET not configured — refusing user-deleted callback");
    return NextResponse.json({ error: "Cron secret not configured" }, { status: 503 });
  }
  if (!isAuthHeaderValid(provided, secret)) {
    log.warn("User-deleted callback unauthorized", { hasHeader: provided !== null });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  const { userId } = parsed.data;

  try {
    const [ownerClearedRooms, deletedMemberships, anonymizedMessages, deletedCheckIns] =
      await prisma.$transaction([
        prisma.room.updateMany({
          where: { ownerId: userId },
          data: { ownerId: null },
        }),
        prisma.roomMembership.deleteMany({ where: { userId } }),
        prisma.chatMessage.updateMany({
          where: { userId },
          data: { userId: null },
        }),
        prisma.checkIn.deleteMany({ where: { userId } }),
      ]);

    log.info("User-deleted cleanup complete", {
      userId,
      ownerClearedRooms,
      deletedMemberships,
      anonymizedMessages,
      deletedCheckIns,
    });
    return NextResponse.json({
      ok: true,
      stats: { ownerClearedRooms, deletedMemberships, anonymizedMessages, deletedCheckIns },
    });
  } catch (e) {
    log.error("User-deleted cleanup failed", {
      userId,
      error: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}
