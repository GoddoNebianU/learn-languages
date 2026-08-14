/**
 * lint:auth — 每个 "use server" 导出都必须执行 auth 检查（引擎见
 * `@lernu/auth-tooling/check-auth`，`// @public` 豁免语义亦在该处定义）。
 *
 * learn-everything 是 auth 宿主（login/signup/forgot-password/reset 天然
 * 公开），所以这里大多数合法逻辑都是 `// @public`。此守卫拦截任何在调用
 * auth.api.getSession 之前就触碰私有/受限数据的新 server action。
 */
import { runAuthCheck } from "@lernu/auth-tooling/check-auth";

// 函数体中出现以下任意一项即视为执行了 auth 检查。
runAuthCheck({
  appName: "learn-everything",
  patterns: [
    "auth.api.getSession",
    "getCurrentUserId",
    "requireUserId",
    "requireAdmin",
    "getApiUserId",
  ],
  fixHints: ["Call auth.api.getSession() in the function"],
});
