/**
 * 导航到一个已经过 `getSafeSubdomainRedirectPath` 校验的重定向目标。
 *
 * 一律整页导航（window.location.href）：登录成功意味着 session cookie 变了，
 * 而 Next 客户端路由（router.push）复用 Router Cache 里的共享 root layout——
 * Navbar 的登录态由 layout 服务端渲染，不会随页面段刷新，表现为
 * 「登录成功但 header 仍是 Sign In」。整页导航强制服务端带新 cookie 重渲染
 * 整棵树；跨子域（白名单内的绝对 *.lernu.cc URL）本来就必须整页导航。
 *
 * 供认证页面在成功 sign-in 后使用，使 SSO 往返——lang.lernu.cc →
 * lernu.cc/login → 回到 lang.lernu.cc——对同 host 与跨子域重定向都正确。
 */
export function navigateToSafeRedirect(target: string): void {
  window.location.href = target;
}
