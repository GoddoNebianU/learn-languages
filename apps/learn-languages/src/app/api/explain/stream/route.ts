export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { serverEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";

const log = createLogger("explain-stream-proxy");

/**
 * 讲解流式接口（SSE）代理：认证在本端（session cookie），实际生成在 learn-ai。
 * 客户端 useExplainStream 无需改动。
 */
export async function POST(request: NextRequest): Promise<Response> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const upstream = await fetch(`${serverEnv.AI_SERVICE_URL}/api/ai/explain/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${serverEnv.AI_SERVICE_SECRET}`,
    },
    body: JSON.stringify({ ...body, userId }),
  });

  if (!upstream.ok) {
    const err = await upstream.json().catch(() => null);
    log.error("AI explain upstream failed", { status: upstream.status });
    return NextResponse.json(err ?? { error: "AI service error" }, { status: upstream.status });
  }

  return new Response(upstream.body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
