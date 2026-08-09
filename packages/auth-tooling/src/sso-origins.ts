/** 生产环境 SSO origins——*.lernu.cc 上的 3 个 auth app。 */
export const SSO_ORIGINS = [
  "https://lernu.cc",
  "https://lang.lernu.cc",
  "https://room.lernu.cc",
] as const;

/** 仅 dev 环境的 SSO origins——127.0.0.1 上的伪子域。 */
export const SSO_DEV_ORIGINS = [
  "http://dev.lernu.cc:43220",
  "http://lang.dev.lernu.cc:43221",
  "http://room.dev.lernu.cc:43224",
] as const;

/**
 * 为当前环境解析 trustedOrigins。
 * 仅当 NODE_ENV === "development" 时才包含 dev origins，
 * 因此生产构建不会意外包含它们。
 */
export function resolveTrustedOrigins(): string[] {
  return [
    ...SSO_ORIGINS,
    ...(process.env.NODE_ENV === "development" ? SSO_DEV_ORIGINS : []),
  ];
}
