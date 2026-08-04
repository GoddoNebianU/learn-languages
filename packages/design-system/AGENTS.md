# @goddonebianu/design-system

lernu.cc monorepo 的纯展示层 UI 原语。CVA + Radix 组件 + `cn` + theme provider/presets + tokens.css。**零业务耦合契约**——禁止 import `next/*`、`next-intl`、`better-auth`、`Prisma` 或任何项目业务类型。5 个 app 均通过 subpath exports 消费（`@goddonebianu/design-system/<name>`）；消费端禁止 barrel 聚合导入。

完整 scope 边界、入口策略、消费端接线见根 [`AGENTS.md`](../../AGENTS.md)「共享包分层」一节。

## 配置契约

- 本包**禁止直接读 `process.env`**（由 ESLint `no-restricted-syntax` 对 `process.env.*` MemberExpression 访问强制）。任何 env 派生值（主题、locale 等）由消费 app 负责——本包只从 props 渲染。
- 所有运行时配置必须经 props 从消费 app 传入。本包导出无状态展示组件 + 主题原语，绝不持有运行时配置。

## 消费接线（Consumption）

### 内容清单

- **32 UI 原语**：`accordion`、`alert`、`avatar`、`badge`、`button`、`card`、`container`、`dialog`、`dropdown-menu`、`empty-state`、`field`、`heading`、`icon-button`、`input`、`label`、`modal`、`navbar`、`popover`、`progress`、`range`、`scroll-area`、`select`、`separator`、`skeleton`、`spinner`、`stack`、`switch`、`table`、`tabs`、`text`、`textarea`、`tooltip`
- **工具**：`cn`（clsx + tailwind-merge）
- **主题**：`theme-provider`、`theme-presets`、`themes.json`（14 presets）、`tokens.css`

### 发布形态

发 **TypeScript 源码**（`.tsx` / `.ts`）而非预打包 ESM/CJS——Tailwind v4 可经 `@source` 扫描组件 class，Next.js / Vite 直接从 `node_modules` 编译 TSX。

### Monorepo 消费

作为 pnpm workspace 包（`workspace:*`）被 5 个 app 消费——无 git URL、无 registry auth、无 preinstall hook。改 `packages/design-system/src/` 源码即生效（无需 bump 版本、无需 `pnpm update`）：

```json
"dependencies": {
  "@goddonebianu/design-system": "workspace:*"
}
```

消费端接线：每个 app 的 `globals.css` 在 `@import "tailwindcss"` 之后加：

```css
@import "@goddonebianu/design-system/tokens.css";
/* 裸包名 @source 在 Next.js CSS 管线不解析（黑盒 bug）——必须用显式相对路径：
   globals.css 在 app/ 用 ../node_modules/...，learn-languages 在 src/app/ 用 ../../ */
@source "../node_modules/@goddonebianu/design-system/src";
```

`next.config.ts` 加 `transpilePackages`：

```ts
const nextConfig: NextConfig = {
  transpilePackages: ["@goddonebianu/design-system"],
};
```

### 用法

每个原语经显式 subpath 导入，禁止裸 `@goddonebianu/design-system`（barrel 聚合导入不支持——subpath 保证 tree-shaking 与清晰度）：

```tsx
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { ThemeProvider } from "@goddonebianu/design-system/theme-provider";
```

### Peer dependencies

- `react` >= 18
- `react-dom` >= 18

### License

MIT

> **消费接线唯一真源**：本节是 5 个 app 接线的权威文档（`globals.css` 的 `@source` + `tokens.css` 导入、`transpilePackages`、subpath 导入、禁 barrel）。消费端 app 的 `AGENTS.md` 只引用本节，**不得复述本接线**（历史上有 3 个 app 各抄一遍导致漂移）。

## 维护

| 你改了                                  | 必须同步                                         |
| --------------------------------------- | ------------------------------------------------ |
| 新增/移除 UI 原语                       | 「内容清单」                                     |
| 改 tokens / theme                       | 根 `AGENTS.md`「共享包分层」+ 所有消费端 rebuild |
| 改接线方式（@source/transpilePackages） | 本节 + 所有消费端 `AGENTS.md` 链接               |
