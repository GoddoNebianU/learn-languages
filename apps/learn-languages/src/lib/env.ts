import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { isServerBuildPhase } from "@lernu/infra-tooling/env";

// Build 时跳过 zod 校验：env.ts 被 import 链拉进 Next.js page data collection
// 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
// 构建阶段跳过校验的判定见 @lernu/infra-tooling/env 的 isServerBuildPhase()。

// learn-languages 的类型化、已校验环境变量。
//
// 用 @t3-oss/env-nextjs + Zod v4 基于 process env 的校验替代了原先烘焙进 JSON 的
// 配置（config.json + src/lib/config.ts）。把调用方从 `config` 迁到 `serverEnv`
// 是增量进行的（任务 3-5）；config.ts 在任务 6 之前保持不动。
//
// 为什么用 emptyStringAsUndefined：空赋值（`ENABLE_SIGNUP=`）否则会以 `""` 放行
// 并让 `z.stringbool("")` 崩溃。把空字符串当作 undefined 处理，就能让未设置或空的
// 环境变量走 `.default(true)`。注意：`stringbool` 是 `ZodCodec<ZodString, ZodBoolean>`，
// 因此它的 `.default()` 接收的是输出类型（boolean），而非输入字符串。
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
    /** learn-ai 独立服务地址（docker 网络内 http://learn-ai:3000；dev 用 localhost:43225）。 */
    AI_SERVICE_URL: z
      .string()
      .url("AI_SERVICE_URL must be a valid URL")
      .default("http://learn-ai:3000"),
    /** 调用 learn-ai 的共享密钥（与 learn-ai 的 AI_SERVICE_SECRET 同值）。 */
    AI_SERVICE_SECRET: z.string().min(1, "AI_SERVICE_SECRET is required"),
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
  // 严格模式：每个 key 都必须逐字映射到 process.env.KEY。禁止解构——t3-env 的
  // Next.js 变体要求显式映射，以便把 server-only 的 key 从 client bundle 中摇掉。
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
    AI_SERVICE_URL: process.env.AI_SERVICE_URL,
    AI_SERVICE_SECRET: process.env.AI_SERVICE_SECRET,
    RATE_LIMIT_DAILY_LIMIT: process.env.RATE_LIMIT_DAILY_LIMIT,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_LERNU_ORIGIN: process.env.NEXT_PUBLIC_LERNU_ORIGIN,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuildPhase(),
});
