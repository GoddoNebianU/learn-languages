/**
 * lernu.cc 门户认证 URL 的集中化构建器（Vite 版）。
 *
 * - 登录 / 登出页面在 lernu.cc 宿主上（跨子域 SSO）。
 * - `?redirect=` 必须是宿主认可的 `*.lernu.cc` 绝对 URL；未配置 app origin
 *   时回退相对路径（dev 友好，生产必须设置 VITE_PUBLIC_BASE_URL）。
 */

const LERNU_ORIGIN = (
  import.meta.env.VITE_LERNU_ORIGIN ||
  (import.meta.env.DEV ? "http://dev.lernu.cc:43220" : "https://lernu.cc")
).replace(/\/+$/, "");

function appOrigin(): string {
  const configured = import.meta.env.VITE_PUBLIC_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

function absoluteRedirectTarget(currentPath: string): string {
  const origin = appOrigin();
  return origin ? `${origin}${currentPath}` : currentPath;
}

/** `https://lernu.cc/login?redirect=<当前页面的绝对 URL>`。 */
export function loginRedirectUrl(currentPath: string): string {
  const target = absoluteRedirectTarget(currentPath);
  return `${LERNU_ORIGIN}/login?redirect=${encodeURIComponent(target)}`;
}

/** `https://lernu.cc/logout`——由宿主清除 `.lernu.cc` 的 session cookie。 */
export function hostLogoutUrl(): string {
  return `${LERNU_ORIGIN}/logout`;
}
