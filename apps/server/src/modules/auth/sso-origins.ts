export interface TrustedOriginEnv {
  NODE_ENV: "development" | "production" | "test";
  BETTER_AUTH_URL: string;
  EXTRA_TRUSTED_ORIGINS?: string;
}

/**
 * better-auth trustedOrigins：公开 origin + 可选额外 origin。
 *
 * 单 origin 部署只需要 `BETTER_AUTH_URL`。本地开发时 Vite 开发服务器
 * 与 API 服务端口不同，额外放行 localhost 的 dev 端口；反向代理/多域名
 * 场景可通过 `EXTRA_TRUSTED_ORIGINS`（逗号分隔）追加。
 */
export function resolveTrustedOrigins(env: TrustedOriginEnv): string[] {
  const origins = new Set<string>([env.BETTER_AUTH_URL]);

  if (env.NODE_ENV === "development") {
    origins.add("http://localhost:43220");
    origins.add("http://localhost:43231");
    origins.add("http://127.0.0.1:43220");
    origins.add("http://127.0.0.1:43231");
  }

  for (const origin of (env.EXTRA_TRUSTED_ORIGINS ?? "").split(",")) {
    const trimmed = origin.trim();
    if (trimmed) origins.add(trimmed);
  }

  return [...origins];
}
