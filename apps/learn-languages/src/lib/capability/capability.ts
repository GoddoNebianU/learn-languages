import { serverEnv } from "@/lib/env";

// Capabilities & services are read from process.env via @/lib/env (validated
// at startup by Zod). No DB reads, no cache, no invalidation.
//
// Public API stays async-shaped to keep callers stable (the previous impl was
// async because it hit the DB; keep `await getCapabilities()` etc.).

const capabilities = {
  signup: serverEnv.ENABLE_SIGNUP,
  userProfile: serverEnv.ENABLE_USER_PROFILE,
  social: serverEnv.ENABLE_SOCIAL,
  email: serverEnv.ENABLE_EMAIL,
};

export async function getCapabilities(): Promise<Record<string, boolean>> {
  return { ...capabilities };
}

export async function hasCapability(name: string): Promise<boolean> {
  return capabilities[name as keyof typeof capabilities] ?? false;
}

// ─── Service config accessors ──

export function getLlmConfig() {
  return {
    apiKey: serverEnv.LLM_API_KEY,
    apiUrl: serverEnv.LLM_API_URL,
    modelName: serverEnv.LLM_MODEL_NAME,
  };
}

export function getTtsConfig() {
  return { apiKey: serverEnv.TTS_API_KEY };
}

export function getRateLimitConfig() {
  return { dailyLimit: serverEnv.RATE_LIMIT_DAILY_LIMIT };
}
