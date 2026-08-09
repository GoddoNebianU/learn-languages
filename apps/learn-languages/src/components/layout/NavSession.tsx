"use client";

/**
 * learn-languages session 集群 —— 来自 shared-business 的薄 re-export。
 *
 * learn-languages 是 auth 消费者：/login 是一个标记，经 loginRedirectUrl(pathname)
 * 解析为跨域宿主 URL。MobileMenu 使用 <a>（variant="anchor"），因为
 * 「/login」之类的条目会被解析为绝对 lernu.cc URL。
 *
 * 保留为本地文件，使 Navbar.tsx 中已有的
 * `import { UserLink, MobileMenuSession }` 调用点保持不变。
 */
export { UserLink, MobileMenuSession } from "@lernu/shared-business/nav-session";
