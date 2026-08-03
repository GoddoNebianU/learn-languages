// 在 Next.js server boot 时触发 env.ts 的 zod 校验（env.ts 在 build 阶段通过
// NEXT_PHASE === "phase-production-build" 跳过校验，避免把 build 绑死在运行时
// secret 上）。instrumentation.ts 只在 server boot 时跑、不在 build 时跑，
// 因此把校验挪到这里 = 保留 fail-fast 但解耦 build。
// 参考：https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
import "./src/lib/env";

export async function register() {
  // no-op: 上方 import "./src/lib/env" 的副作用负责校验。
}
