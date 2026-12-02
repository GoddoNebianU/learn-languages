import { z } from "zod";

/**
 * 运行时环境契约（fail-fast）。
 *
 * 运行时只从容器注入的环境变量读取（docker-compose env_file）；
 * 本地开发由 Bun 自动加载 `.env` / `.env.<NODE_ENV>` / `.env.local`。
 * env 由 Bun 自动加载，无额外加载器。
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /** Bind address. In production behind a proxy, use 127.0.0.1. */
  HOST: z.string().default("0.0.0.0"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:43231"),
  /** 反向代理/多域名时追加 trusted origins（逗号分隔）。 */
  EXTRA_TRUSTED_ORIGINS: z.string().optional(),

  SMTP_HOST: z.string().min(1, "SMTP_HOST is required"),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .default("false")
    .transform((value) => value === "true"),
  SMTP_USER: z.string().min(1, "SMTP_USER is required"),
  SMTP_PASS: z.string().min(1, "SMTP_PASS is required"),
  SMTP_FROM: z.string().min(1, "SMTP_FROM is required"),

  /**
   * Optional: only needed when the AI routes are reached over HTTP. In-process
   * consumers call the exported service functions directly and do not need it.
   */
  AI_SERVICE_SECRET: z.string().min(1).optional(),

  LLM_API_KEY: z.string().min(1, "LLM_API_KEY is required"),
  LLM_API_URL: z.string().url("LLM_API_URL must be a valid URL"),
  LLM_MODEL_NAME: z.string().min(1, "LLM_MODEL_NAME is required"),
  LLM_MAX_TOKENS: z.coerce.number().int().positive().default(4096),
  TTS_API_KEY: z.string().min(1, "TTS_API_KEY is required"),
  RATE_LIMIT_DAILY_LIMIT: z.coerce.number().int().positive().default(3000),

  ENABLE_SIGNUP: z.stringbool().default(true),
  ENABLE_USER_PROFILE: z.stringbool().default(true),
  ENABLE_SOCIAL: z.stringbool().default(true),
  ENABLE_EMAIL: z.stringbool().default(true),

  /** 生产环境 SPA 静态产物根目录（web-lang 的 dist）。 */
  WEB_ROOT: z.string().optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

/** 解析并缓存运行时环境；进程启动时调用一次，失败即退出。 */
export function loadEnv(
  source: Record<string, string | undefined> = Bun.env,
): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid server environment:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
