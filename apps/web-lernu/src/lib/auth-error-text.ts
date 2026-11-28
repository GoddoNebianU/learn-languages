import {
  resolveAuthErrorMessageKey,
  type AuthErrorFlow,
} from "@/lib/auth-error-message";

/**
 * Resolve a better-auth error to a translated string in the `auth` namespace,
 * falling back to the caller's flow-specific message.
 */
export function authErrorText(
  t: (key: string, values?: Record<string, unknown>) => string,
  error: unknown,
  flow: AuthErrorFlow,
  fallbackKey: string,
): string {
  const key = resolveAuthErrorMessageKey(error, flow);
  return t(key ? `auth.${key}` : `auth.${fallbackKey}`);
}
