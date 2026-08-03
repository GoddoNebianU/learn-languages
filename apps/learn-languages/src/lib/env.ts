import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Build 时跳过 zod 校验：env.ts 被 import 链拉进 Next.js page data collection
// 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
const isServerBuild = process.env.NEXT_PHASE === "phase-production-build";

// Typed, validated environment variables for learn-languages.
//
// Replaces the JSON-baked config (config.json + src/lib/config.ts) with
// process-env-backed validation via @t3-oss/env-nextjs + Zod v4. Migrating
// callers from `config` to `serverEnv` is incremental (tasks 3-5); config.ts
// stays untouched until task 6.
//
// Why emptyStringAsUndefined: an empty assignment (`ENABLE_SIGNUP=`) would
// otherwise pass through as `""` and crash `z.stringbool("")`. Treating
// empty-string-as-undefined lets `.default(true)` kick in for unset-or-empty
// env vars. Note: `stringbool` is a `ZodCodec<ZodString, ZodBoolean>`, so its
// `.default()` takes the OUTPUT type (boolean), not the input string.
export const serverEnv = createEnv({
  server: {
    DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
    BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
    BETTER_AUTH_URL: z
      .string()
      .url("BETTER_AUTH_URL must be a valid URL (e.g. https://lang.lernu.cc)")
      .optional(),
    NODE_ENV: z.enum(["development", "production", "test"]),
    ENABLE_SIGNUP: z.stringbool({ error: "ENABLE_SIGNUP must be 'true' or 'false'" }).default(true),
    ENABLE_USER_PROFILE: z
      .stringbool({ error: "ENABLE_USER_PROFILE must be 'true' or 'false'" })
      .default(true),
    ENABLE_SOCIAL: z.stringbool({ error: "ENABLE_SOCIAL must be 'true' or 'false'" }).default(true),
    ENABLE_EMAIL: z.stringbool({ error: "ENABLE_EMAIL must be 'true' or 'false'" }).default(true),
    LLM_API_KEY: z.string().min(1, "LLM_API_KEY is required"),
    LLM_API_URL: z.string().url("LLM_API_URL must be a valid URL"),
    LLM_MODEL_NAME: z.string().min(1, "LLM_MODEL_NAME is required"),
    TTS_API_KEY: z.string().min(1, "TTS_API_KEY is required"),
    RATE_LIMIT_DAILY_LIMIT: z.coerce
      .number()
      .int()
      .positive("RATE_LIMIT_DAILY_LIMIT must be a positive integer")
      .default(3000),
  },
  client: {
    NEXT_PUBLIC_BASE_URL: z.string().default("https://lang.lernu.cc"),
    NEXT_PUBLIC_LERNU_ORIGIN: z.string().default("https://lernu.cc"),
    NEXT_PUBLIC_POSTHOG_KEY: z.string().default(""),
    NEXT_PUBLIC_POSTHOG_HOST: z.string().default("https://app.posthog.com"),
  },
  // Strict mode: every key must be mapped literally to process.env.KEY.
  // No destructuring — the Next.js variant of t3-env requires the explicit
  // mapping so it can tree-shake server-only keys out of client bundles.
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NODE_ENV: process.env.NODE_ENV,
    ENABLE_SIGNUP: process.env.ENABLE_SIGNUP,
    ENABLE_USER_PROFILE: process.env.ENABLE_USER_PROFILE,
    ENABLE_SOCIAL: process.env.ENABLE_SOCIAL,
    ENABLE_EMAIL: process.env.ENABLE_EMAIL,
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_API_URL: process.env.LLM_API_URL,
    LLM_MODEL_NAME: process.env.LLM_MODEL_NAME,
    TTS_API_KEY: process.env.TTS_API_KEY,
    RATE_LIMIT_DAILY_LIMIT: process.env.RATE_LIMIT_DAILY_LIMIT,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_LERNU_ORIGIN: process.env.NEXT_PUBLIC_LERNU_ORIGIN,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuild,
});
