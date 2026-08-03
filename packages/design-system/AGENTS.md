# @goddonebianu/design-system

lernu.cc monorepo 的纯展示层 UI 原语。CVA + Radix 组件 + `cn` + theme provider/presets + tokens.css。**零业务耦合契约**——禁止 import `next/*`、`next-intl`、`better-auth`、`Prisma` 或任何项目业务类型。5 个 app 均通过 subpath exports 消费（`@goddonebianu/design-system/<name>`）；消费端禁止 barrel 聚合导入。

完整 scope 边界、入口策略、消费端接线见根 [`AGENTS.md`](../../AGENTS.md)「共享包分层」一节。

## 配置契约

- 本包**禁止直接读 `process.env`**（由 ESLint `no-restricted-syntax` 对 `process.env.*` MemberExpression 访问强制）。任何 env 派生值（主题、locale 等）由消费 app 负责——本包只从 props 渲染。
- 所有运行时配置必须经 props 从消费 app 传入。本包导出无状态展示组件 + 主题原语，绝不持有运行时配置。
