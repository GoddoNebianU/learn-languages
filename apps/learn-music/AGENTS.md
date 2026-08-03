# LEARN-MUSIC · 学音乐

## 概览

音乐学习工具（听音训练 + 音高检测）。React 19 + TypeScript + Next.js 16（App Router）+ Tailwind CSS v4。经 next-intl 支持 8 语言 i18n（en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE；cookie-based，无 URL locale 段——与 learn-everything / learn-languages 同架构）。Zustand v5 做单一全局 store。消费 `@goddonebianu/design-system` 的 UI 原语（card/shadow 美学）。Docker compose 部署（service `learn-music`，子域名 `music.lernu.cc`）。

## 目录结构

```
app/
├── globals.css                # @import "tailwindcss" + body 样式（font-family: mono）
├── layout.tsx                 # 根布局：NextIntlClientProvider + <Toaster/> + getLocale/getMessages
├── page.tsx                   # / — 落地页（server component，getTranslations）
├── pitch-echo/page.tsx        # /pitch-echo — 麦克风音高检测 + 下落音符（"use client"）
├── pitch-practice/page.tsx    # /pitch-practice — 听音训练 quiz
└── recorder/page.tsx          # /recorder — 竖笛指法表 + 音频回放
proxy.ts                       # 基于 cookie 的 locale 检测（Accept-Language → locale cookie）
src/
├── config/
│   └── i18n.ts                # SUPPORTED_LOCALES（8 locale）+ DEFAULT_LOCALE
├── globalStore.ts             # Zustand（单 store，当前只有 dbThreshold）
├── i18n/
│   └── request.ts             # getRequestConfig：读 locale cookie → import messages/<locale>.json
├── lib/                       # 所有业务逻辑——见 src/lib/AGENTS.md
│   ├── audio.ts               # playRandomKey——谐波 + ADSR 合成
│   ├── canvas.ts              # mCanvasDraw（麦克风）、aCanvasDraw（音频文件）
│   ├── config.ts              # CANVAS_WIDTH/HEIGHT、键数、DEFAULT_SONG_URL、START_Y_M
│   ├── piano.ts               # PIANO_KEYS（88 键 A0–C8）、PianoKey、getKeyByFreq
│   ├── recorderData.ts        # 竖笛音名/键/唱名映射
│   ├── useMicPitch.ts         # Hook：麦克风 → 经 pitchy 实时音高
│   ├── useAudioFilePitch.ts   # Hook：音频 URL → 离线音高提取
│   ├── recorderSolfege.ts     # 竖笛唱名映射（RecorderFingering 用）
│   ├── math.ts                # emaStep、smoothPitchBuffer 等数学工具
│   └── utils.ts               # delay 等通用工具
└── components/
    ├── Piano.tsx              # 响应式钢琴键盘（flex 布局）——业务特化，非 design-system 原语
    ├── MyCanvas.tsx           # Canvas 封装（固定分辨率，CSS 缩放显示）——业务特化
    ├── AccuracyForm.tsx       # 7 列精度网格 + 进度条——业务特化
    ├── RecorderFingering.tsx  # 竖笛指法表的 CSS sprite 裁剪——业务特化
    └── LanguageSwitcher.tsx   # 下拉菜单（8 locale，每页 header）——写 locale cookie + window.location.reload
messages/
├── en-US.json                 # 英文——namespaces：navbar, home, common, pitchEcho, pitchPractice, recorder, shared
├── zh-CN.json                 # 中文
├── ug-CN.json                 # 维文（RTL 阿拉伯字母；经 .font-ug 用内置 Noto Naskh 字体）
├── eo.json                    # 世界语
├── fr-FR.json                 # 法语
├── es-ES.json                 # 西班牙语
├── it-IT.json                 # 意大利语
└── de-DE.json                 # 德语
```

## 查找指引

| 任务              | 位置                                            | 说明                                                                                                                                         |
| ----------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 改音频回放/声音   | `src/lib/audio.ts`                              | `playRandomKey`——谐波 + ADSR 包络                                                                                                            |
| 改钢琴键域        | `src/lib/config.ts` + `src/lib/audio.ts`        | `MIN_KEY_INDEX`、`MAX_KEY_INDEX`、`PRACTICE_RANGE`                                                                                           |
| 改 canvas 绘图    | `src/lib/canvas.ts`                             | `mCanvasDraw`（麦克风）、`aCanvasDraw`（音频文件）                                                                                           |
| 加新页面          | `app/<segment>/page.tsx`                        | server page：`getTranslations`；client page：`"use client"` + `useTranslations`                                                              |
| 加新 locale       | `src/config/i18n.ts` + `messages/<locale>.json` | 往 `SUPPORTED_LOCALES` 加 code、建 message 文件（镜像 `en-US.json` 的所有 namespace）、往 `LanguageSwitcher` 的静态 `languages` 数组加原生名 |
| 改全局状态        | `src/globalStore.ts`                            | Zustand——当前只有 `dbThreshold`                                                                                                              |
| 改钢琴可视化      | `src/components/Piano.tsx`                      | 响应式 flex 布局，与 canvas 对齐                                                                                                             |
| 改精度显示        | `src/components/AccuracyForm.tsx`               | 7 列网格 + 进度条                                                                                                                            |
| 改竖笛指法显示    | `src/components/RecorderFingering.tsx`          | 从 `public/recorder/zhifa.png` 做 CSS sprite 裁剪                                                                                            |
| 改竖笛音名/键数据 | `src/lib/recorderData.ts`                       | 音 index、唱名映射、sprite 常量                                                                                                              |
| 加/改翻译         | `messages/*.json`                               | key 结构：`navbar.*`、`home.*`、`common.*`、`pitchEcho.*`、`pitchPractice.*`、`recorder.*`、`shared.*`                                       |
| 改 locale 配置    | `src/config/i18n.ts`                            | `SUPPORTED_LOCALES`、`DEFAULT_LOCALE`                                                                                                        |
| 改语言切换器      | `src/components/LanguageSwitcher.tsx`           | 下拉菜单；写 `locale` cookie + `window.location.reload()`                                                                                    |
| 改 proxy matcher  | `proxy.ts`（根）                                | 自定义 cookie-based locale 检测（Next.js 16 `proxy.ts`）                                                                                     |
| 跑 i18n lint      | `pnpm lint:i18n`                                | 基于 AST 的死键 + 翻译完整性检查（scripts/lint/find-unused-i18n-keys.ts）                                                                    |

## 约定

- **`@goddonebianu/design-system` 组件库（card/shadow 美学）**: 通用 UI 元素（按钮、卡片、容器、表单控件等）一律使用包内原语，禁重写本地等价物。Subpath 导入（`@goddonebianu/design-system/button`），禁 barrel 聚合导入。
- **Card/shadow 布局**: 每页内容区用 `<Card>` 包裹（`variant="default"` 默认带 `shadow-xl`）；首页工具入口用 `<Card>` 网格 + hover 上浮 + `hover:shadow-primary`；header 用 `<Container>` + `shadow-sm` + `bg-card`；页面外层背景用 `bg-background-secondary`（让 card 浮起来）。
- **专业化组件不动**: Piano / MyCanvas / AccuracyForm / RecorderFingering 是业务特化的布局/绘图，不替换为 design-system 原语；它们可作为 `<Card>` 的子元素。
- **Button 用法**: 按钮统一用 `<Button variant=... size=...>`，variants：`default` / `secondary` / `outline` / `ghost` / `destructive` / `link`。需要链接用 `<Button asChild><Link>...</Link></Button>`（Button `asChild` 用 Radix Slot 合并 className 到 `<a>`）。`<Button leftIcon>` 仅在非 `asChild` 模式下生效。
- **IconButton 用法**: 纯图标按钮（删除/清空等）用 `<IconButton icon={...} tone="muted|danger" />`。需链接导航时不能用 IconButton（无 `asChild`），改用 `<Button asChild variant="ghost" size="sm">` + Link。
- **cn()** 从 `@goddonebianu/design-system/cn` 导入——clsx + tailwind-merge。所有条件 className 都用它。
- **page 组件 default export**，lib 工具与小组件用 named export。
- **next-intl i18n（cookie-based，8 locale）**: locale 从 `locale` cookie 解析（首次访问由 `proxy.ts` 按 Accept-Language 检测，覆盖 zh/fr/es/it/de/ug/eo 语系）。client 组件用 `useTranslations('Namespace')`，server 组件用 `getTranslations('Namespace')`。无 URL locale 段——导航用标准 `next/link`。切换语言经 `LanguageSwitcher` 下拉写 cookie + `window.location.reload()`。维文（ug-CN）经 `.font-ug` utility 用内置 Noto Naskh Arabic 字体（与 learn-languages 同 setup）。
- **Container 用法**: 内容宽度约束用 `<Container size="2xl" padding="sm">`（工具页 + 首页统一宽度）。
- **Tailwind CSS v4**: 经 `app/globals.css` 里的 `@import "tailwindcss"`。`@source "../node_modules/@goddonebianu/design-system/src"` + `@import "@goddonebianu/design-system/tokens.css"` 已配（扫描包内 class + 注入语义 token）。
- **React Compiler** 已启用（`next.config.ts` 里 `reactCompiler: true`）——不要手写 `useMemo`/`useCallback`/`memo()`。
- **禁 `as any`**、禁 `@ts-ignore`——由 eslint（`eslint-config-next` + typescript-eslint）兜底。
- **所有用户可见文本**必须用 `useTranslations()` / `getTranslations()` 的 `t()`——组件里不许硬编码中文/英文。
- **LanguageSwitcher** 在每页 header（右侧）——基于 `@goddonebianu/design-system/dropdown-menu` 的下拉菜单，8 个 locale 项（原生名）。客户端写 `locale` cookie + `window.location.reload()`。
- **Hook 放 lib/**——`useMicPitch`、`useAudioFilePitch` 与纯工具同置，无单独 `hooks/` 目录。
- **路径别名** `@/*` → `./src/*`（tsconfig paths）。
- **错误处理**: `async/await` + try/catch，或 `.then().catch()`——绝不裸 `.then()` 不带 `.catch()`。

## 反模式（本项目）

- Piano/Canvas **不要用固定像素宽度**——必须响应式（flex-1 + CSS width:100%）。
- **不要**把 `@goddonebianu/design-system` 原语复制成本地组件——直接 import 原语（subpath 导入，禁 barrel）。
- **不要**把专业化组件（Piano / MyCanvas / AccuracyForm / RecorderFingering）替换成 design-system 原语——它们编码了业务特定的布局/绘图逻辑。
- **不要**把 `<Button leftIcon={...}>` 和 `asChild` 一起用——`asChild` 模式不渲染 `leftIcon` 包装；把图标放进子元素里（如 `<Button asChild><Link><Icon/>{text}</Link></Button>`）。
- **不要**硬编码用户可见字符串——改用 i18n `t()` key。
- **不要**手写 `useMemo` / `useCallback` / `memo()`——React Compiler 负责记忆化。
- **不要**只给一个 locale 加新 i18n key 而不同步所有 `SUPPORTED_LOCALES`——`lint:i18n` 强制翻译完整性（缺失 key 和空占位符永远失败，不走 baseline）。

## 命令

```bash
pnpm dev            # next dev——dev server
pnpm build          # next build——生产构建
pnpm start          # next start——服务生产构建
pnpm lint           # eslint
pnpm lint:max-lines # 文件行数上限检查（scripts/lint/check-file-length.ts）
pnpm lint:i18n      # 基于 AST 的 i18n 死键 + 翻译完整性检查（--check 模式）
pnpm format         # prettier --check .
pnpm format:fix     # prettier --write .
```

Husky `pre-commit` 运行 `lint-staged`（root `.lintstagedrc.json`：`prettier --write` on `*.{ts,tsx,css,json,md}`；eslint 不在 pre-commit 跑，单独 `pnpm lint`）。

## 环境配置

learn-music **不读取任何 `process.env.*`**（已验证）。无 `src/lib/env.ts`、无 zod 校验、无 `BETTER_AUTH_*` / `DATABASE_URL` / `CRON_SECRET` 等运行时依赖。`apps/learn-music/Dockerfile` 只有 `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`，构建与运行均不消费任何业务环境变量——`next build` 与 standalone server 不需要环境变量。

## 备注

- `pitchy` 库负责麦克风音高检测——见 `src/lib/useMicPitch.ts`。
- canvas 内部分辨率固定（config.ts 的 `CANVAS_WIDTH`/`CANVAS_HEIGHT`），显示缩放靠 CSS。
- `sonner` toast 库经 `app/layout.tsx` 里的 `<Toaster position="top-center" />` 全局挂载。
- 音频合成用多谐波振荡器（三角波 + 正弦泛音）+ ADSR 包络。
- 本项目无测试（未装框架、无 test 脚本）。
- 部署经 Docker compose（根 `docker-compose.yml`，service `learn-music`）；完整 runbook 见根 `AGENTS.md`。无 `.github/workflows` CI 流水线。
- locale 基于 cookie（无 URL 段）。`proxy.ts` 在首次访问时按 Accept-Language 检测（覆盖 zh/fr/es/it/de/ug/eo 语系）并写 `locale` cookie。切换语言经 `LanguageSwitcher` 下拉更新 cookie + `window.location.reload()`。
- `app/globals.css` 在 body 上硬编码 `font-family: mono`（未用 Tailwind 字体 utility）。
- i18n lint（`pnpm lint:i18n`）用基于 AST 的分析（`scripts/lint/i18n/ast-analyzer.ts`）——检测死键、缺失翻译、空占位符、动态 key 位点。已知未用 key 的基线在 `scripts/lint/i18n-unused-baseline.json`。
