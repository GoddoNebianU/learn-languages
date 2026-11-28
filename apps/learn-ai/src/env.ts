import { z } from "zod";

/**
 * learn-ai 环境变量（纯 zod，启动时 fail-fast 校验）。
 * tsc/typecheck 只检查不执行，因此无需 build 期跳过校验。
 */
const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .url("DATABASE_URL must be a valid PostgreSQL connection string"),
  AI_SERVICE_SECRET: z.string().min(1, "AI_SERVICE_SECRET is required"),
  LLM_API_KEY: z.string().min(1, "LLM_API_KEY is required"),
  LLM_API_URL: z.string().url("LLM_API_URL must be a valid URL"),
  LLM_MODEL_NAME: z.string().min(1, "LLM_MODEL_NAME is required"),
  LLM_MAX_TOKENS: z.coerce.number().int().positive().default(4096),
  TTS_API_KEY: z.string().min(1, "TTS_API_KEY is required"),
  RATE_LIMIT_DAILY_LIMIT: z.coerce.number().int().positive().default(3000),
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().default(""),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().default("https://app.posthog.com"),
});

export const serverEnv = envSchema.parse(process.env);
