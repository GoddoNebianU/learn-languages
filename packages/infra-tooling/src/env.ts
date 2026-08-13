/**
 * env 校验的共享辅助。
 *
 * 各 app 的 src/lib/env.ts 都是 @t3-oss/env-nextjs + zod 的逐 app schema，
 * 唯一重复的是「next build 阶段跳过 zod 校验」这一条不变量（防止 build 被
 * 运行时 secret 绑死，反容器化）。此处收拢该判断，各 app env.ts 只写自己的
 * schema。
 */

/** 当前是否为 next build 阶段（page data collection，不应做运行时 env 校验）。 */
export function isServerBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}
