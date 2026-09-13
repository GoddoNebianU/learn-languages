# @goddonebianu/design-system

lernu.cc monorepo 的纯展示层 UI 原语。CVA + Radix 组件 + `cn` + theme provider/presets + tokens.css。**零业务耦合契约**——禁止 import `next/*`、`next-intl`、`better-auth`、`Prisma` 或任何项目业务类型。5 个 app 均通过 subpath exports 消费（`@goddonebianu/design-system/<name>`）；消费端禁止 barrel 聚合导入。

完整 scope 边界、入口策略、消费端接线见根 [`AGENTS.md`](../../AGENTS.md)「共享包分层」一节。

## 配置契约

- 本包**禁止直接读 `process.env`**（由 ESLint `no-restricted-syntax` 对 `process.env.*` MemberExpression 访问强制）。任何 env 派生值（主题、locale 等）由消费 app 负责——本包只从 props 渲染。
- 所有运行时配置必须经 props 从消费 app 传入。本包导出无状态展示组件 + 主题原语，绝不持有运行时配置。

## 消费接线（Consumption）

### 内容清单

- **32 UI 原语**：`accordion`、`alert`、`avatar`、`badge`、`button`、`card`、`container`、`dialog`、`dropdown-menu`、`empty-state`、`field`、`heading`、`icon-button`、`input`、`label`、`modal`、`navbar`、`popover`、`progress`、`range`、`scroll-area`、`segmented`、`select`、`separator`、`skeleton`、`spinner`、`stack`、`switch`、`table`、`tabs`、`text`、`textarea`
- **工具**：`cn`（clsx + tailwind-merge）
- **主题**：`theme-provider`（内部消费 `theme-presets`/`themes.json`，二者无公开 subpath 导出）、`tokens.css`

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

## 间距与尺寸基准（硬约束）

- **全站 Tailwind 标准 4px 基准**：`h-N = N×4px`、`gap-2 = 8px` 等数值类心智模型固定为官方默认，不做任何缩放。
- **禁止覆盖 `--spacing` / `--text-*` 全局变量**。理由：`--spacing` 是全部间距 utility 的基数、`--text-*` 是字号体系基数，覆盖任一会静默缩放全站间距或字号。历史事故：曾把 `--spacing` 改为 `0.1875rem`（3px 基准），全站间距与字号静默 ×0.75，肉眼难察觉。强制者：根 `pnpm lint` 的 `check-tokens-no-override` 脚本。
- 具名间距 token（`--spacing-xs..2xl`）与过渡 token（`--transition-*`）不是 Tailwind 基数变量，不受此约束，可在 `:root` 正常维护。

## Token 命名注意

- **z-index 走 Tailwind v4.3.3 命名空间 `--z-index-*`**：`tokens.css` 的 `--z-index-modal: 50`（`@theme` 内）生成 `.z-modal` utility，全部 overlay 组件依赖它。**不要改成 `--z-modal`**，那样不会生成 `.z-*` utility（有实测破坏风险）。新增层级 token 一律用 `--z-index-*` 前缀。
- **`--radius-full: 9999px` 不可删除**：被 `packages/shared-business/src/globals.css:80` 的 `::-webkit-scrollbar-thumb` 消费（`border-radius: var(--radius-full)`）。shared-business 在 Must-NOT 修改范围内，删它需先改消费方。

## 组件默认行为记录

> 以下记录对应当前实现（D4/D7/D10/D11/D13 等决策已落地）。改组件行为前先对照本节；行为变更需同步本节。

### 视觉默认（纸面风）

- 全站视觉语言：暖白纸面（`--background` 系）+ whisper 边框（`--border: rgba(0,0,0,0.1)`）+ 低透明度多层阴影 + 单一强调色走 `--primary-*`（默认主题 `teal`，与 tokens.css `:root` 同源，`check-theme-default-sync` 强制）。
- **Button**：`rounded-sm`（4px）、`font-medium`、无默认阴影；outline 为 1px 边框。
- **Card**：`rounded-lg`（12px）；`default` = whisper 边 + `shadow-primary`（纸卡静止态），`bordered` = 仅边框，`elevated` = 深层软阴影，`flat` = 纯色面；clickable hover 升到 `shadow-lg`。
- **Badge**：全圆角药丸。
- **表单字段（Input/Select/Textarea）**：`rounded-sm`；`default` 变体为 1px 下划线。
- **Navbar**：白底 + whisper 下边线 + 墨色前景（`text-foreground` / `hover:bg-muted`），无底色横幅。

### 交互行为

- **Button**：默认 `type="button"`。`href` 分支 disabled/loading 加 `pointer-events-none opacity-50` + `aria-disabled`（`<a>` 不能用 disabled 属性）；`asChild` 分支把 `disabled={disabled || loading}` + `aria-busy` 传给 Slot。**限制**：`asChild` + `<a>` 子元素时 disabled 不阻止点击（浏览器在 anchor 上忽略 disabled）。
- **Text**：默认 `as="span"`；`as="strong"`/`as="em"` 强制 `font-bold`/`italic`，semantic class 在 `cn()` 中置于 className 之后，consumer 的 `font-normal`/`not-italic` 无法覆盖。
- **Stack**：数值 gap 不在 GAP_MAP 时回退为内联 style（`gap: ${gap * 0.25}rem`）。动态 `gap-[...]` 类对 Tailwind v4 JIT 不可见；内联 style 优先级高于 consumer className 的 `gap-*` 覆盖（当前仓库只有 `gap={6}/{8}`，无此消费方）。
- **Dialog/Modal/Popover/Tooltip/DropdownMenu**：无动画类。`animate-in/out`、`fade-*`、`zoom-*` 是死类（设计系统不自带 tailwindcss-animate）；Radix 即时开合，无进出场动画。
- **Spinner**：无默认 aria-label（消费端负责传本地化 aria-label）。
- **Progress**：默认 `showLabel=true`；`indeterminate` 省略 `aria-valuenow`、加 `aria-valuetext="indeterminate"`。
- **Field**：`cloneElement` 注入 `aria-required`；`aria-invalid` 双源现状保留（Field 与 input/select/textarea 的 error prop 并存）。
- **CardBody**：无默认 padding（padding 由 Card 的 `padding` prop 控制，默认 `md`）。
- **Segmented**：`value` 未命中任何 option 时不渲染滑动指示器。

## 维护

| 你改了                                                              | 必须同步                                                       |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| 新增/移除 UI 原语                                                   | 「内容清单」                                                   |
| 改 tokens / theme                                                   | 根 `AGENTS.md`「共享包分层」+ 所有消费端 rebuild               |
| 改默认主题色阶（tokens.css `:root` 或 themes.json 对应预设）        | 双真源同步由 `check-theme-default-sync` 强制（根 `pnpm lint`） |
| 改接线方式（@source/transpilePackages）                             | 本节 + 所有消费端 `AGENTS.md` 链接                             |
| 改数值类 token（`--spacing`/`--text-*`/`--z-index-*`/`--radius-*`） | 「间距与尺寸基准」+「Token 命名注意」                          |
| 改组件默认行为（type/as/animation/disabled 语义等）                 | 「组件默认行为记录」                                           |
