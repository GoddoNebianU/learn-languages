import { serverEnv } from "@/lib/env";

// 能力与服务从 process.env 经 @/lib/env 读取（启动时由 Zod 校验）。无 DB 读取、无
// 缓存、无失效。
//
// 公开 API 保持 async 形态以保持调用方稳定（此前的实现是 async 的，因为它访问 DB；
// 保留 `await getCapabilities()` 等）。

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

// ─── 服务配置访问器 ──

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
