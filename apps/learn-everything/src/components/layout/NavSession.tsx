"use client";

/**
 * learn-everything session 簇——来自 shared-business 的薄再导出。
 *
 * learn-everything 是 SSO 宿主：它拥有 /login 与 /profile 作为本地
 * 路由，因此 sign-in href 是静态的 "/login"（无跨 origin 重定向）。
 * MobileMenu 对本地路由使用 next/link（variant="link"）。
 *
 * 保留为本地文件，使 Navbar.tsx 中现有的
 * `import { UserLink, MobileMenuSession }`
 * 引用点保持不变。
 */
export { UserLink, MobileMenuSession } from "@lernu/shared-business/nav-session";
