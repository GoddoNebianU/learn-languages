# @lernu/shared-business

lernu.cc monorepo 中允许业务耦合的共享组件。跨 app 同构业务组件（`language-switcher`、`auth-form-shell`、共享 next-intl messages）——这些若不抽取就得在各消费端复制粘贴。**auth 形状走 type passthrough 契约**——本包只通过 props（内联声明的 typed interface 或 `import type` 引入）引用 auth 类型，绝不直接 import better-auth 或其 Prisma client。依赖：`@goddonebianu/design-system`（`workspace:*`）+ `lucide-react`；peer-deps `next` / `next-intl` / `react`。

完整 scope、入口策略、消费端接线见根 [`AGENTS.md`](../../AGENTS.md)「共享包分层」一节。

## 配置契约

- 本包**禁止直接读 `process.env`**（由 ESLint `no-restricted-syntax` 对 `process.env.*` MemberExpression 访问强制）。env 派生值（auth origin、locale、base URL）由消费 app 负责——作为 props 传入。
- 所有运行时配置必须经 props 从消费 app 传入。本包可为 auth/session 形状声明 typed interface（type passthrough），但绝不自行实例化或读取这些值。

## 维护

| 你改了                    | 必须同步                                            |
| ------------------------- | --------------------------------------------------- |
| 新增/移除共享组件         | 本文件首段 + 消费端 `AGENTS.md` 链接                |
| 改共享 next-intl messages | 根 `AGENTS.md`「i18n 共享约定」+ 所有消费端 rebuild |
