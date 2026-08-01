import { config } from "@/lib/config";

// Capabilities & services are read from config.json (single source of truth,
// baked at build time). No DB reads, no cache, no invalidation.
//
// Public API stays async-shaped to keep callers stable (the previous impl was
// async because it hit the DB; keep `await getCapabilities()` etc.).

export async function getCapabilities(): Promise<Record<string, boolean>> {
  return { ...config.capabilities };
}

export async function hasCapability(name: string): Promise<boolean> {
  return config.capabilities[name as keyof typeof config.capabilities] ?? false;
}

export async function getServices() {
  return config.services;
}

// ─── Service config accessors (typed pass-throughs) ──

export function getLlmConfig(services: typeof config.services) {
  return services.llm;
}

export function getTtsConfig(services: typeof config.services) {
  return services.tts;
}

export function getRateLimitConfig(services: typeof config.services) {
  return services.rateLimit;
}
