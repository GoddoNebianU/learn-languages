# LEARN-MUSIC · 学音乐

音乐学习工具（听音训练 + 音高检测）。技术栈：React 19 + TypeScript + Next.js 16（App Router）+ Tailwind CSS v4 + next-intl（8 语言，cookie-based，机制见根 `AGENTS.md`「i18n 共享约定」）+ Zustand v5（单一全局 store）。消费 `@goddonebianu/design-system` 的 UI 原语（card/shadow 美学）。**无 auth、不读任何 process.env（强制者:`lint` 的 no-restricted-syntax）**：无 env 校验文件、无 zod 校验、无 `BETTER_AUTH_*` / `DATABASE_URL` / `CRON_SECRET` 依赖——极简是设计不变量（见「硬约束」）；Dockerfile 只有 `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`，`next build` 与 standalone server 都不需要业务环境变量。部署 `music.lernu.cc`（Docker compose，runbook 见 [`docs/ops/DEPLOYMENT.md`](../../docs/ops/DEPLOYMENT.md)）。无测试（未装框架、无 test 脚本）、无 `.github/workflows` CI 流水线。

## 任务完成流程

每次代码修改完成后，按顺序执行：

```
1. pnpm lint            # eslint
2. pnpm lint:i18n       # AST 死键 + 翻译完整性
3. pnpm lint:max-lines  # 400 行上限
4. pnpm typecheck       # tsc --noEmit
5. pnpm build           # 构建验证
6. git commit           # 提交改动
```

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。删除/重命名文件时，必须同步更新引用该文件的导入。公共钩子（pre-commit lint-staged）在根 `.husky/`。

## 硬约束

- **无 auth 是设计不变量**——纯客户端听音训练工具，无用户数据、无服务端业务；不要引入 auth 依赖（⚠ 未强制）
- **不要读取任何 process.env，也不要新增 env 校验文件**——`next build` 与 standalone server 都不需要业务环境变量，保持零 env 依赖（强制者:`lint` 的 no-restricted-syntax——process.env 读取禁令；env 校验文件禁令 ⚠ 未强制）
- Piano/Canvas **不要用固定像素宽度**——必须响应式（flex-1 + CSS width:100%）（⚠ 未强制）
- **不要**把 `@goddonebianu/design-system` 原语复制成本地组件——直接 import 原语（subpath 导入，禁 barrel）（⚠ 未强制）
- **不要**把专业化组件（Piano / MyCanvas / AccuracyForm / RecorderFingering / TinWhistleFingering）替换成 design-system 原语——它们编码了业务特定的布局/绘图逻辑，可作为 `<Card>` 的子元素（⚠ 未强制）
- **不要**把 `<Button leftIcon={...}>` 和 `asChild` 一起用——`asChild` 模式不渲染 `leftIcon` 包装；把图标放进子元素里（如 `<Button asChild><Link><Icon/>{text}</Link></Button>`）（⚠ 未强制）
- **不要**硬编码用户可见字符串——所有用户可见文本必须用 `useTranslations()` / `getTranslations()` 的 `t()`，组件里不许硬编码中文/英文（⚠ 未强制）
- **不要**只给一个 locale 加新 i18n key 而不同步所有 `SUPPORTED_LOCALES`——缺失 key 和空占位符永远失败，不走 baseline（强制者:`lint:i18n`）

## 架构不变量

- **`config.ts` 是所有可调参数的唯一真源**——别处不许出现魔数（键域、canvas 尺寸、方块大小、FPS、阈值全在 `src/lib/config.ts`）
- canvas 绘图在固定像素坐标系（`CANVAS_WIDTH`×`CANVAS_HEIGHT`）进行——显示缩放纯靠 `MyCanvas` 的 CSS
- 音频合成用多谐波振荡器（三角波 + 正弦泛音）+ ADSR 包络（`src/lib/audio.ts`）；`pitchy` 库做自相关音高检测（无 ML、无 WASM）
- 音频流水线文件表 + 依赖图见 [`src/lib/AGENTS.md`](src/lib/AGENTS.md)（L2 局部约定）

## 关键业务规则

- **Button 用法**：`<Button variant=... size=...>`，variants：`default` / `secondary` / `outline` / `ghost` / `destructive` / `link`。需要链接用 `<Button asChild><Link>...</Link></Button>`（Button `asChild` 用 Radix Slot 合并 className 到 `<a>`）
- **IconButton 用法**：纯图标按钮（删除/清空等）用 `<IconButton icon={...} tone="muted|danger" />`。需链接导航时不能用 IconButton（无 `asChild`），改用 `<Button asChild variant="ghost" size="sm">` + Link
- **Card/shadow 布局**：每页内容区用 `<Card>` 包裹（`variant="default"` = whisper 边 + `shadow-primary` 纸卡静止态）；首页工具入口用 `<Card>` 网格 + clickable hover 升 `shadow-lg` + 上浮；header 用 `<Container>` + `shadow-sm` + `bg-card`；页面外层背景用 `bg-background-secondary`；内容宽度用 `<Container size="2xl" padding="sm">`
- **page 组件 default export**，lib 工具与小组件用 named export
- **Hook 放 lib/**——`useMicPitch`、`useAudioFilePitch` 与纯工具同置，无单独 hooks 目录
- **路径别名** `@/*` → `./src/*`
- `app/globals.css` 在 body 上硬编码 `font-family: mono`（未用 Tailwind 字体 utility）
- `sonner` toast 库经 `app/layout.tsx` 里的 `<Toaster position="top-center" />` 全局挂载
- **维文（ug-CN）**经 `.font-ug` utility 用内置 Noto Naskh Arabic 字体（与 learn-languages 同 setup）；`LanguageSwitcher` 在每页 header（右侧），写 `locale` cookie + `window.location.reload()`

## 共享工具清单

- **`cn()`** 从 `@goddonebianu/design-system/cn` 导入（clsx + tailwind-merge）——所有条件 className 都用它，不要裸 `clsx` 或模板字符串
- **`playRandomKey`**（`src/lib/audio.ts`）：唯一音频回放入口（谐波 + ADSR 合成）
- 通用 UI 原语一律从 `@goddonebianu/design-system` 消费（接线见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)）

## 查找指引

| 任务                        | 位置                                                                                                | 说明                                                                                                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 改音频回放/声音             | `src/lib/audio.ts`                                                                                  | `playRandomKey`——谐波 + ADSR 包络                                                                                                                                                                   |
| 改钢琴键域                  | `src/lib/config.ts` + `src/lib/audio.ts`                                                            | `MIN_KEY_INDEX`、`MAX_KEY_INDEX`、`PRACTICE_RANGE`                                                                                                                                                  |
| 改 canvas 绘图              | `src/lib/canvas.ts`                                                                                 | `mCanvasDraw`（麦克风）、`aCanvasDraw`（音频文件）                                                                                                                                                  |
| 加新页面                    | `app/<segment>/page.tsx`                                                                            | server page：`getTranslations`；client page：`"use client"` + `useTranslations`                                                                                                                     |
| 加新 locale                 | `src/config/i18n.ts` + `messages/<locale>.json`                                                     | 往 `SUPPORTED_LOCALES` 加 code、建 message 文件（镜像 `en-US.json` 的所有 namespace）、往共享 `LanguageSwitcher` 的 `LOCALE_LABELS`（`packages/shared-business/src/language-switcher.tsx`）加原生名 |
| 改全局状态                  | `src/globalStore.ts`                                                                                | Zustand——`dbThreshold`                                                                                                                                                                              |
| 改钢琴可视化                | `src/components/Piano.tsx`                                                                          | 响应式 flex 布局，与 canvas 对齐                                                                                                                                                                    |
| 改精度显示                  | `src/components/AccuracyForm.tsx`                                                                   | 7 列网格 + 进度条                                                                                                                                                                                   |
| 改竖笛指法显示              | `src/components/RecorderFingering.tsx`                                                              | 从 `public/recorder/zhifa.png` 做 CSS sprite 裁剪                                                                                                                                                   |
| 改竖笛音名/键数据           | `src/lib/recorderData.ts`                                                                           | 音 index、唱名映射、sprite 常量                                                                                                                                                                     |
| 改哨笛指法显示              | `src/components/TinWhistleFingering.tsx`                                                            | 纯 CSS 六孔指法图（非 sprite，双主题安全）                                                                                                                                                          |
| 改哨笛指法数据              | `src/lib/tinWhistleData.ts`                                                                         | D 调哨笛指法表（29 音 × 6 孔，前两个八度半音齐全，含第三八度强超吹）、MIDI→频率、按唱名查找                                                                                                         |
| 改音序交互（竖笛/哨笛共用） | `src/lib/useNoteSequence.ts`、`src/lib/useSequencePlayer.ts`、`src/components/NoteSequenceCard.tsx` | 音序状态 + 回声式回放（正向+反向）+ 构建卡片；回放包络参数在 `config.ts`                                                                                                                            |
| 加/改翻译                   | `messages/*.json`                                                                                   | key 结构：`navbar.*`、`home.*`、`common.*`、`pitchEcho.*`、`pitchPractice.*`、`recorder.*`、`tinWhistle.*`、`shared.*`                                                                              |
| 改 locale 配置              | `src/config/i18n.ts`                                                                                | `SUPPORTED_LOCALES`、`DEFAULT_LOCALE`                                                                                                                                                               |
| 改语言切换器                | `src/components/layout/LanguageSettings.tsx`                                                        | 本地薄封装（cookie 变体）；实现在 `packages/shared-business/src/language-switcher.tsx`——下拉菜单写 `locale` cookie + `window.location.reload()`                                                     |
| 改 proxy matcher            | `proxy.ts`（根）                                                                                    | 自定义 cookie-based locale 检测（Next.js 16 `proxy.ts`）                                                                                                                                            |
| 跑 i18n lint                | `pnpm lint:i18n`                                                                                    | 基于 AST 的死键 + 翻译完整性检查（scripts/lint/find-unused-i18n-keys.ts）                                                                                                                           |

## 命令

<!-- generated:commands -->

| 命令             | 执行                                                      |
| ---------------- | --------------------------------------------------------- |
| `dev`            | `next dev`                                                |
| `build`          | `next build`                                              |
| `start`          | `next start`                                              |
| `lint`           | `eslint`                                                  |
| `lint:max-lines` | `tsx ../../scripts/lint/check-file-length.ts`             |
| `lint:i18n`      | `tsx ../../scripts/lint/find-unused-i18n-keys.ts --check` |
| `typecheck`      | `tsc --noEmit`                                            |
| `format`         | `prettier --check .`                                      |
| `format:fix`     | `prettier --write .`                                      |

<!-- /generated:commands -->

两个非显而易见的 lint：`pnpm lint:max-lines` 检查文件行数上限（根 `scripts/lint/check-file-length.ts`）；`pnpm lint:i18n` 以 `--check` 模式跑 AST 死键 + 翻译完整性（根 `scripts/lint/find-unused-i18n-keys.ts`）。改动后的完整执行顺序见「任务完成流程」。

## 维护

| 你改了             | 必须同步                                                                |
| ------------------ | ----------------------------------------------------------------------- |
| 音频/音高/键域逻辑 | 「架构不变量」+ [`src/lib/AGENTS.md`](src/lib/AGENTS.md) 文件表与依赖图 |
| 新增页面           | 「查找指引」表                                                          |
| 新增/删除 lint     | 「任务完成流程」                                                        |

通用工程纪律（禁 as any / React Compiler / `.then()` 无 `.catch()` / 内联 SVG 等）见根 `AGENTS.md`「通用代码纪律」；i18n 机制见根 `AGENTS.md`「i18n 共享约定」；design-system 接线见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。
