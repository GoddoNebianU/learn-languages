import { serverEnv } from "../env";

/** LLM 配置（DeepSeek 兼容 OpenAI 接口）。 */
export function getLlmConfig() {
  return {
    apiKey: serverEnv.LLM_API_KEY,
    apiUrl: serverEnv.LLM_API_URL,
    modelName: serverEnv.LLM_MODEL_NAME,
    maxTokens: serverEnv.LLM_MAX_TOKENS,
  };
}

/** TTS 配置。 */
export function getTtsConfig() {
  return { apiKey: serverEnv.TTS_API_KEY };
}

/** 每日 AI 调用上限。 */
export function getRateLimitConfig() {
  return { dailyLimit: serverEnv.RATE_LIMIT_DAILY_LIMIT };
}
