import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

/**
 * 导航到一个已经过 `getSafeSubdomainRedirectPath` 校验的重定向目标。
 * 同源相对目标使用 Next.js 客户端路由；绝对 URL（白名单内的
 * *.lernu.cc 子域）需要一次完整的浏览器导航，因此降级到
 * `window.location.href`。
 *
 * 供认证页面在成功 sign-in / sign-up / reset 后使用，使
 * SSO 往返——lang.lernu.cc → lernu.cc/login → 回到 lang.lernu.cc——
 * 对同 host 与跨子域重定向都能正常工作。
 */
export function navigateToSafeRedirect(target: string, router: AppRouterInstance): void {
  // 绝对 URL（https://...）→ 跨 origin 导航，即便 eTLD+1 相同。
  if (/^https?:\/\//i.test(target)) {
    window.location.href = target;
    return;
  }
  router.push(target);
}
