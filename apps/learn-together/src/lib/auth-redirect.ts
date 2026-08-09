/**
 * lernu.cc 门户上 auth URL 的集中构造器。
 *
 * learn-together 不拥有自己的 login/signup/logout 页面 —— 它们在 `lernu.cc`
 * 宿主上（跨子域 SSO，见 plan learn-together T9/T14）。本 app 里每个"请登录"
 * 的入口都必须指向那里，并带 `?redirect=<绝对当前页 URL>`，使宿主在登录成功
 * 后能把用户送回 together 子域。宿主的 `getSafeSubdomainRedirectPath` 只允许
 * `*.lernu.cc` 绝对 URL（加上同源的相对路径），所以 redirect 值必须是绝对的。
 *
 * 子域无法删除父域（`.lernu.cc`）cookie，所以登出在宿主侧：together 跳到
 * 这里让宿主清掉它设的 cookie。
 *
 * 这些 helper 是 SSR 安全的：它们只读构建时内联的 NEXT_PUBLIC env 变量（不碰
 * `window`），所以可在 server 和 client 组件的 render 中调用。
 */

// 宿主 origin（lernu.cc 门户）。默认为生产宿主，使流程无需额外配置即可工作；
// 本地 dev 按环境覆盖（NEXT_PUBLIC_LERNU_ORIGIN=http://dev.lernu.cc:43220 指向
// 本地宿主）。
// 用 `||`（不是 `??`）使空串赋值也回退 —— `??` 会把 `""` 放行，产生一个坏掉的
// `${""}/login?redirect=...` URL。
const LERNU_ORIGIN = process.env.NEXT_PUBLIC_LERNU_ORIGIN || "https://lernu.cc";

// 本 app 自己的公开 origin，如 https://room.lernu.cc。复用 SEO base URL，使
// redirect 目标是宿主认作兄弟子域的绝对 `*.lernu.cc` URL。未设时回退为相对
// 路径 —— 登录后跨子域回跳必须用绝对 URL。
const APP_ORIGIN = process.env.NEXT_PUBLIC_BASE_URL || "";

function absoluteRedirectTarget(currentPath: string): string {
  return APP_ORIGIN ? `${APP_ORIGIN}${currentPath}` : currentPath;
}

/** `https://lernu.cc/login?redirect=<绝对当前页 URL>`。 */
export function loginRedirectUrl(currentPath: string): string {
  const target = absoluteRedirectTarget(currentPath);
  return `${LERNU_ORIGIN}/login?redirect=${encodeURIComponent(target)}`;
}

/** `https://lernu.cc/logout` —— 宿主清除 `.lernu.cc` session cookie。 */
export function hostLogoutUrl(): string {
  return `${LERNU_ORIGIN}/logout`;
}
