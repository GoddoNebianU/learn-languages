/**
 * lernu.cc 门户上认证 URL 的集中化构建器。
 *
 * learn-languages 不再拥有自己的登录 / 注册 / 登出页面——它们位于 `lernu.cc` 宿主
 * 上（跨子域 SSO，见 learn-together 计划 T9/T14）。本 app 中每个「请登录」入口都
 * 必须指向那里，并带上 `?redirect=<当前页面的绝对 URL>`，以便宿主在登录成功后将
 * 用户送回 lang 子域。宿主的 `getSafeSubdomainRedirectPath` 只允许 `*.lernu.cc`
 * 绝对 URL（以及同源相对路径），因此 redirect 值必须是绝对 URL。
 *
 * 子域无法删除父域（`.lernu.cc`）的 cookie，因此登出分两步：lang 先让 DB session
 * 失效，然后重定向到这里让宿主清除它设置的 cookie。
 *
 * 这些辅助函数是 SSR 安全的：它们只读取 build 时内联进来的 NEXT_PUBLIC 环境变量
 * （不访问 `window`），因此可在服务器组件和客户端组件的渲染中调用。
 */

// 宿主 origin（lernu.cc 门户）。默认指向生产宿主，无需额外配置即可工作；本地开发
// 时按环境覆盖（NEXT_PUBLIC_LERNU_ORIGIN=http://dev.lernu.cc:43220 指向本地宿主）。
// 用 `||`（而非 `??`），这样赋空字符串也会回落——`??` 会放行 `""` 并生成坏的
// `${""}/login?redirect=...` URL。
const LERNU_ORIGIN = process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc";

// 本 app 自己的公开 origin，如 https://lang.lernu.cc。复用 SEO base URL，使
// redirect 目标是宿主认可为兄弟子域的绝对 `*.lernu.cc` URL。未设置时回落为相对
// 路径——跨子域登录后返回时必须用绝对 URL。
const APP_ORIGIN = process.env.NEXT_PUBLIC_BASE_URL || "";

function absoluteRedirectTarget(currentPath: string): string {
  return APP_ORIGIN ? `${APP_ORIGIN}${currentPath}` : currentPath;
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
