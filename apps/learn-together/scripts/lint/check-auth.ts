/**
 * lint:auth — 每个 "use server" 导出都必须执行 auth 检查（引擎见
 * `@lernu/auth-tooling/check-auth`，`// @public` 豁免语义亦在该处定义）。
 *
 * learn-together 是只读 SSO 消费者。仅有的 auth 入口是 getCurrentUserId
 * （读取）和 requireUserId（守卫）。没有 admin/LLM 层（与 learn-languages
 * 不同），因此不存在那些模式。
 */
import { runAuthCheck } from "@lernu/auth-tooling/check-auth";

runAuthCheck({
  appName: "learn-together",
  patterns: ["getCurrentUserId", "requireUserId"],
  fixHints: ["Call getCurrentUserId() / requireUserId() in the function"],
});
