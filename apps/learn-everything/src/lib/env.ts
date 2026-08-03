import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Build 时跳过 zod 校验：env.ts 被 /login 等页面的 import 链拉进 Next.js page
// data collection 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
const isServerBuild = process.env.NEXT_PHASE === "phase-production-build";

// Typed, validated environment variables for learn-everything (portal + SSO host).
//
// SMTP_SECURE deliberately uses `z.string().transform(...).pipe(z.boolean())`
// instead of `z.stringbool()`: the transform accepts ONLY the exact string
// "true" (everything else, including "1"/"yes"/"on", maps to false). This
// preserves the exact truthy set of the previous raw-zod implementation —
// switching to `stringbool()` would broaden acceptance and silently change
// behavior for operators who set SMTP_SECURE=1 etc.
//
// `emptyStringAsUndefined` makes an empty assignment (`SMTP_SECURE=`) behave
// as "unset" rather than passing `""` into the transform.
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
  client: {},
  // Strict mode: every key must be mapped literally to process.env.KEY.
  // The Next.js variant of t3-env requires the explicit mapping so it can
  // tree-shake server-only keys out of client bundles.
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
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuild,
});
