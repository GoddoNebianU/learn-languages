import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { isServerBuildPhase } from "@lernu/infra-tooling/env";

// Build 时跳过 zod 校验：env.ts 被 /login 等页面的 import 链拉进 Next.js page
// data collection 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
// 构建阶段跳过校验的判定见 @lernu/infra-tooling/env 的 isServerBuildPhase()。

// learn-everything（门户 + SSO 宿主）的类型化、经校验的环境变量。
//
// SMTP_SECURE 刻意使用 `z.string().transform(...).pipe(z.boolean())`
// 而非 `z.stringbool()`：该 transform 只接受精确字符串
// "true"（其余如 "1"/"yes"/"on" 一律映射为 false）。这
// 保留了此前裸 zod 实现完全相同的真值集合——改用
// `stringbool()` 会扩大接受范围，并对设置了 SMTP_SECURE=1 等的运维
// 人员静默改变行为。
//
// `emptyStringAsUndefined` 使空赋值（`SMTP_SECURE=`）表现为
// "未设置"，而非把 `""` 传入 transform。
export const serverEnv = createEnv({
  server: {
    DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
    BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
    BETTER_AUTH_URL: z
      .string()
      .url("BETTER_AUTH_URL must be a valid URL (e.g. https://lernu.cc)")
      .optional(),
    SMTP_HOST: z.string().min(1, "SMTP_HOST is required"),
    SMTP_PORT: z.coerce.number().int().positive("SMTP_PORT must be a positive integer"),
    SMTP_SECURE: z
      .string()
      .transform((v) => v === "true")
      .pipe(z.boolean()),
    SMTP_USER: z.string().min(1, "SMTP_USER is required"),
    SMTP_PASS: z.string().min(1, "SMTP_PASS is required"),
    SMTP_FROM: z.string().min(1, "SMTP_FROM is required"),
    NODE_ENV: z.enum(["development", "production", "test"]),
  },
  client: {
    /** 门户公开 origin；`app/layout.tsx` 的 metadataBase 使用（默认 https://lernu.cc）。 */
    NEXT_PUBLIC_BASE_URL: z.string().default("https://lernu.cc"),
  },
  // 严格模式：每个 key 必须字面映射到 process.env.KEY。
  // t3-env 的 Next.js 变体要求显式映射，以便把
  // server-only 的 key 从 client bundle 中 tree-shake 掉。
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_SECURE: process.env.SMTP_SECURE,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_FROM: process.env.SMTP_FROM,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuildPhase(),
});
