/** Production SSO origins — the 3 auth apps on *.lernu.cc. */
export const SSO_ORIGINS = [
  "https://lernu.cc",
  "https://lang.lernu.cc",
  "https://room.lernu.cc",
] as const;

/** Dev-only SSO origins — pseudo-subdomains on 127.0.0.1. */
export const SSO_DEV_ORIGINS = [
  "http://dev.lernu.cc:43220",
  "http://lang.dev.lernu.cc:43221",
  "http://room.dev.lernu.cc:43224",
] as const;

/**
 * Resolve trustedOrigins for the current environment.
 * Dev origins are included only when NODE_ENV === "development",
 * so production builds cannot accidentally include them.
 */
export function resolveTrustedOrigins(): string[] {
  return [
    ...SSO_ORIGINS,
    ...(process.env.NODE_ENV === "development" ? SSO_DEV_ORIGINS : []),
  ];
}
