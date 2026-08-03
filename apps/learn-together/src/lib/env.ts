import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Build 时跳过 zod 校验：env.ts 被 import 链拉进 Next.js page data collection
// 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
const isServerBuild = process.env.NEXT_PHASE === "phase-production-build";

// Typed, validated environment variables for learn-together (auth consumer).
//
// CRON_SECRET is `.optional()` at the schema level (so dev/test boot without
// it), but `createFinalSchema` enforces it as required when NODE_ENV=production
// — the cron sweep route refuses to run without it, and missing it in prod is
// a deploy misconfiguration that should fail boot loudly.
//
// `emptyStringAsUndefined` makes an empty assignment (`CRON_SECRET=REDACTED
// as "unset" so the conditional-required check triggers correctly.
export const serverEnv = createEnv({
  server: {
    DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
    BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
    BETTER_AUTH_URL: z
      .string()
      .url("BETTER_AUTH_URL must be a valid URL (e.g. https://room.lernu.cc)")
      .optional(),
    /** Shared secret for the cron sidecar sweep route. Required in production
     * (enforced by createFinalSchema below); optional in dev (no cron triggers). */
    CRON_SECRET: z.string().min(1).optional(),
    NODE_ENV: z.enum(["development", "production", "test"]),
  },
  client: {
    NEXT_PUBLIC_BASE_URL: z.string().default("https://room.lernu.cc"),
  },
  // Strict mode: every key must be mapped literally to process.env.KEY.
  // The Next.js variant of t3-env requires the explicit mapping so it can
  // tree-shake server-only keys out of client bundles.
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuild,
  // Documented t3-env hook (env.t3.gg/docs/core#createfinalschema). Runs after
  // the per-key schemas parse, so we can express cross-key rules: CRON_SECRET
  // is conditionally required when running in production.
  createFinalSchema: (shape, _isServer) =>
    z.object(shape).superRefine((data, ctx) => {
      if (data.NODE_ENV === "production" && !data.CRON_SECRET) {
        ctx.addIssue({
          code: "custom",
          message: "CRON_SECRET is required in production",
          path: ["CRON_SECRET"],
        });
      }
    }),
});
