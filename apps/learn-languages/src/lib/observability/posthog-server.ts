import { PostHog } from "posthog-node";
import { createLogger } from "@/lib/logger";

const log = createLogger("posthog-server");

/**
 * Server-side PostHog client for AI Observability ($ai_generation / $ai_trace).
 *
 * Distinct from the browser `posthog-js` client (`src/app/posthog-provider.tsx`):
 * this one runs in Server Actions / API routes and feeds the LLM Observability
 * pipeline. Reuses the same project token (`NEXT_PUBLIC_POSTHOG_KEY`) — PostHog
 * project tokens are safe to expose (ingest-only, no read access).
 *
 * When the token is missing the client is constructed with a placeholder and
 * `enabled` flips to false — every capture call becomes a silent no-op so the
 * main flow never depends on observability being available.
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
    // PostHog tolerates a dummy key; we additionally gate calls via `enabled`.
    return { client: new PostHog("disabled", { host: resolveHost() }), enabled: false };
  }
  return {
    client: new PostHog(key, {
      host: resolveHost(),
      // Server Actions / API routes are short-lived: flush eagerly so events
      // are not lost when the request finishes. The @posthog/ai helper also
      // supports `captureImmediate: true` per-call for hard serverless cases.
      flushAt: 1,
    }),
    enabled: true,
  };
}

// HMR-safe singleton: reuse the same client across dev-mode reloads so we don't
// leak socket connections or duplicate event batches.
declare global {
  var __posthogServer: { client: PostHog; enabled: boolean } | undefined;
}

const instance = globalThis.__posthogServer ?? (globalThis.__posthogServer = createClient());

export const posthogServer: PostHog = instance.client;

/** True when a real project token is configured and capture calls will actually emit. */
export const posthogEnabled: boolean = instance.enabled;

/** Call on process exit / SIGTERM in long-running processes to flush pending events. */
export async function shutdownPostHog(): Promise<void> {
  if (!posthogEnabled) return;
  await posthogServer.shutdown();
}
