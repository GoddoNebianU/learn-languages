/**
 * 跨 app 的 locale cookie 常量——单一真源。
 *
 * 本模块必须保持零 import（尤其禁止 next/server）：消费端包括客户端模块
 * （如 learn-languages 的 dictionary 常量），任何依赖都会破坏 client-safe。
 * 含 next/server 的 proxy 逻辑在 ./locale.ts。
 */

export const LOCALE_COOKIE = "locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
