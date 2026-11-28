import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { isServerBuildPhase } from "@lernu/infra-tooling/env";

// Build 时跳过 zod 校验：env.ts 被 import 链拉进 Next.js page data collection
// 阶段，eager 校验会把 build 绑死在运行时 secret 上（反容器化）。
// runtime 校验由 instrumentation.ts 在 boot 时触发（fail fast）。
// NEXT_PHASE 由 Next.js 注入：phase-production-build = next build 阶段。
// 构建阶段跳过校验的判定见 @lernu/infra-tooling/env 的 isServerBuildPhase()。

// learn-together（auth 消费者）的带类型、经校验的环境变量。
//
// CRON_SECRET 在 schema 层是 `.optional()`（使 dev/test 无它也能启动），
// 但 `createFinalSchema` 在 NODE_ENV=production 时强制其为必填 ——
// cron sweep 路由无它则拒绝运行，生产缺失是一个会让 boot 大声失败的部署
// 配置错误。
//
// `emptyStringAsUndefined` 使空赋值（`CRON_SECRET=REDACTED
// 条件必填检查能正确触发。
export const serverEnv = createEnv({
  server: {
    DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
    /** 共享身份库（lernu，auth schema）——better-auth session 校验用。 */
    IDENTITY_DATABASE_URL: z
      .string()
      .url("IDENTITY_DATABASE_URL must be a valid PostgreSQL connection string"),
    BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
    BETTER_AUTH_URL: z
      .string()
      .url("BETTER_AUTH_URL must be a valid URL (e.g. https://room.lernu.cc)")
      .optional(),
    /** cron sidecar sweep 路由的共享 secret。生产必填（由下面的
     * createFinalSchema 强制）；dev 可选（无 cron 触发）。 */
    CRON_SECRET: z.string().min(1).optional(),
    NODE_ENV: z.enum(["development", "production", "test"]),
  },
  client: {
    NEXT_PUBLIC_BASE_URL: z.string().default("https://room.lernu.cc"),
    /** SSO 宿主 origin（登录入口）；Navbar 与 auth-redirect 消费。 */
    NEXT_PUBLIC_LERNU_ORIGIN: z.string().default("https://lernu.cc"),
  },
  // 严格模式：每个 key 必须逐字映射到 process.env.KEY。
  // t3-env 的 Next.js 变体要求显式映射，这样它能把 server-only key 从
  // 客户端 bundle 里 tree-shake 掉。
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    IDENTITY_DATABASE_URL: process.env.IDENTITY_DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_LERNU_ORIGIN: process.env.NEXT_PUBLIC_LERNU_ORIGIN,
  },
  emptyStringAsUndefined: true,
  skipValidation: isServerBuildPhase(),
  // t3-env 的文档化 hook（env.t3.gg/docs/core#createfinalschema）。在
  // 逐 key schema 解析后运行，可表达跨 key 规则：CRON_SECRET 在生产运行时
  // 条件必填。
  createFinalSchema: (shape) =>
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
