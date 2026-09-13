/**
 * 认证错误提示的单一映射：better-auth 客户端错误 → `auth` 命名空间下的
 * i18n 键。返回 null 表示未识别，由调用方兜底。
 *
 * 错误形状为 { message, code?, status }，两类来源：
 * - 路由级错误携带稳定 code（如 INVALID_USERNAME_OR_PASSWORD），按 code
 *   精确映射；未映射的 code 一律回落兜底，绝不按 status 猜测——同一个
 *   status 在不同 code 下语义不同（403 既可能是邮箱未验证，也可能是
 *   INVALID_ORIGIN）。
 * - 无 code 的错误来自本仓库的自定义钩子（邮箱未验证、IP 限流）与
 *   better-auth 内置限流器，按 (flow, status) 映射。
 */

export type AuthErrorFlow = "signIn" | "signUp" | "resetPassword" | "verificationEmail";

/**
 * 键的字面量联合类型是 lint:i18n 静态追踪的前提——调用点的
 * t(resolve(...) ?? "兜底键") 依赖类型检查器解析出全部候选键。
 * 放宽为 string 会让这些键被误判为死键。
 */
export type AuthErrorMessageKey =
  | "errors.tooManyAttempts"
  | "errors.invalidCredentials"
  | "errors.usernameInvalidOrTaken"
  | "errors.emailAlreadyRegistered"
  | "emailNotVerified"
  | "invalidToken";

const CODE_KEYS: Record<string, AuthErrorMessageKey> = {
  INVALID_USERNAME_OR_PASSWORD: "errors.invalidCredentials",
  INVALID_EMAIL_OR_PASSWORD: "errors.invalidCredentials",
  USER_ALREADY_EXISTS: "errors.emailAlreadyRegistered",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "errors.emailAlreadyRegistered",
  USERNAME_IS_ALREADY_TAKEN: "errors.usernameInvalidOrTaken",
  INVALID_USERNAME: "errors.usernameInvalidOrTaken",
  INVALID_TOKEN: "invalidToken",
  TOKEN_EXPIRED: "invalidToken",
};

const FLOW_STATUS_KEYS: Record<AuthErrorFlow, Partial<Record<number, AuthErrorMessageKey>>> = {
  signIn: {
    429: "errors.tooManyAttempts",
    403: "emailNotVerified",
    401: "errors.invalidCredentials",
  },
  signUp: {
    429: "errors.tooManyAttempts",
  },
  resetPassword: {
    429: "errors.tooManyAttempts",
  },
  verificationEmail: {
    429: "errors.tooManyAttempts",
  },
};

type AuthClientErrorShape = { status?: unknown; code?: unknown };

function errorFields(error: unknown): AuthClientErrorShape {
  if (typeof error !== "object" || error === null) return {};
  const fields: AuthClientErrorShape = {};
  if ("status" in error) fields.status = error.status;
  if ("code" in error) fields.code = error.code;
  return fields;
}

export function resolveAuthErrorMessageKey(
  error: unknown,
  flow: AuthErrorFlow
): AuthErrorMessageKey | null {
  const { code, status } = errorFields(error);
  if (typeof code === "string" && code !== "") {
    return CODE_KEYS[code] ?? null;
  }
  if (typeof status !== "number") return null;
  return FLOW_STATUS_KEYS[flow][status] ?? null;
}

/**
 * 邮箱未验证错误由本仓库的 sign-in 前置钩子抛出：403 且无 code。
 * 带 code 的 403（如 INVALID_ORIGIN）不是这个语义，不得触发重发验证邮件 UI。
 */
export function isEmailNotVerifiedError(error: unknown): boolean {
  const { code, status } = errorFields(error);
  return code === undefined && status === 403;
}
