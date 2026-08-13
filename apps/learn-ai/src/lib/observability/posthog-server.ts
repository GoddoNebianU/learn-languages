import { PostHog } from "posthog-node";
import { createLogger } from "@/lib/logger";

const log = createLogger("posthog-server");

/**
 * 服务端 PostHog 客户端，用于 AI 可观测性（$ai_generation / $ai_trace）。
 *
 * 与浏览器端 `posthog-js` 客户端（`src/app/posthog-provider.tsx`）不同：本客户端
 * 运行在 Server Action / API 路由中，为 LLM 可观测性管线喂数据。复用同一个项目
 * token（`NEXT_PUBLIC_POSTHOG_KEY`）——PostHog 项目 token 可以安全暴露（仅限 ingest，
 * 无读取权限）。
 *
 * token 缺失时，客户端用占位符构造，`enabled` 翻为 false——每次 capture 调用都变成
 * 静默 no-op，使主流程绝不依赖可观测性是否可用。
 */

function resolveKey(): string | null {
  return process.env.NEXT_PUBLIC_POSTHOG_KEY ?? null;
}

function resolveHost(): string {
  return process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://app.posthog.com";
}

function createClient(): { client: PostHog; enabled: boolean } {
  const key = resolveKey();
  if (!key) {
    log.warn("NEXT_PUBLIC_POSTHOG_KEY not set — AI observability disabled");
    // PostHog 能容忍假 key；我们再通过 `enabled` 做一层调用门控。
    return {
      client: new PostHog("disabled", { host: resolveHost() }),
      enabled: false,
    };
  }
  return {
    client: new PostHog(key, {
      host: resolveHost(),
      // Server Action / API 路由生命周期短：积极 flush，使事件不在请求结束时丢失。
      // @posthog/ai 辅助函数还支持逐调用 `captureImmediate: true`，应对严苛的
      // serverless 场景。
      flushAt: 1,
    }),
    enabled: true,
  };
}

// HMR 安全的单例：dev 模式重载时复用同一客户端，避免泄漏 socket 连接或重复事件批次。
declare global {
  var __posthogServer: { client: PostHog; enabled: boolean } | undefined;
}

const instance =
  globalThis.__posthogServer ?? (globalThis.__posthogServer = createClient());

export const posthogServer: PostHog = instance.client;

/** 当配置了真实项目 token、capture 调用确实会发事件时为 true。 */
export const posthogEnabled: boolean = instance.enabled;

/** 在长驻进程退出 / SIGTERM 时调用，flush 尚未发送的事件。 */
export async function shutdownPostHog(): Promise<void> {
  if (!posthogEnabled) return;
  await posthogServer.shutdown();
}
