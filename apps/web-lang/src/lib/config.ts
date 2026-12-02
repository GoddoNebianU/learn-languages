/**
 * 认证页 URL 构建器。
 *
 * 登录 / 登出与学习站点同源，因此 redirect 目标只需要相对路径；
 * 不使用跨子域绝对 URL，也不依赖任何固定域名。
 */

/** `/login?redirect=<当前页面路径>`。 */
export function loginRedirectUrl(currentPath: string): string {
  return `/login?redirect=${encodeURIComponent(currentPath)}`;
}

/** `/logout`——同源登出页，调用 `POST /api/logout` 清除 session cookie。 */
export function hostLogoutUrl(): string {
  return "/logout";
}
