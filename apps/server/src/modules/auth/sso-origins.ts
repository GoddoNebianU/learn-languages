/** 生产环境 SSO origins —— *.lernu.cc 上参与 auth 的站点。 */
export const SSO_ORIGINS = [
  "https://lernu.cc",
  "https://lang.lernu.cc",
] as const;

/** 仅 dev 环境的 SSO origins —— 127.0.0.1 上的伪子域。 */
export const SSO_DEV_ORIGINS = [
  "http://dev.lernu.cc:43220",
  "http://lang.dev.lernu.cc:43231",
  "http://music.dev.lernu.cc:43232",
] as const;

/**
 * 为当前环境解析 trustedOrigins。
 * 仅当 NODE_ENV === "development" 时才包含 dev origins。
 */
export function resolveTrustedOrigins(nodeEnv: string): string[] {
  return [
    ...SSO_ORIGINS,
    ...(nodeEnv === "development" ? SSO_DEV_ORIGINS : []),
  ];
}
