export interface AiEnv {
  NODE_ENV: "development" | "production" | "test";
  DATABASE_URL: string;
  AI_SERVICE_SECRET?: string;
  LLM_API_KEY: string;
  LLM_API_URL: string;
  LLM_MODEL_NAME: string;
  LLM_MAX_TOKENS: number;
  TTS_API_KEY: string;
  RATE_LIMIT_DAILY_LIMIT: number;
  POSTHOG_KEY?: string;
  POSTHOG_HOST: string;
}
