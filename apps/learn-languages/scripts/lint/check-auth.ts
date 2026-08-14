/**
 * lint:auth — 每个 "use server" 导出都必须执行 auth 检查（引擎见
 * `@lernu/auth-tooling/check-auth`，`// @public` 豁免语义亦在该处定义）。
 *
 * learn-languages 是 AI 消费者：除 getCurrentUserId/requireUserId 外，
 * ownership 校验族（course/chapter/chapterItem/deck/service）与 callAI
 * 网关（内部完成认证）也算合法 auth 入口。
 */
import { runAuthCheck } from "@lernu/auth-tooling/check-auth";

runAuthCheck({
  appName: "learn-languages",
  patterns: [
    "getCurrentUserId",
    "checkCourseOwnership",
    "checkChapterOwnership",
    "checkChapterItemOwnership",
    "checkDeckOwnership",
    "serviceCheckOwnership",
    "getApiUserId",
    "callAI",
    "requireUserId",
  ],
  fixHints: ["Call getCurrentUserId() / callAI() / requireUserId() in the function"],
});
