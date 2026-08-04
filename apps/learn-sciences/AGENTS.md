# AGENTS.md — 项目协作约定（学科学 · learn-sciences）

科学学科学习工具（考纲 + 公式 + 例题，PWA 离线）。本文件为所有参与者（含 AI 代理）记录本仓库的工程约定。改动代码前请先遵守此处规则。

## 技术栈

- **框架**：Next.js 16 App Router，`output: "standalone"` standalone server（Docker compose 部署，子域名 `sci.lernu.cc`）。
- **React 19** + **TypeScript**（strict）+ **Tailwind CSS v4**（PostCSS `@tailwindcss/postcss`，CSS-first `@theme`）。
- **Zustand v5**（store：syllabus；theme 已废弃，改由 design-system ThemeProvider 提供）。
- **Serwist** PWA（`@serwist/next` + `@serwist/cli`，injectManifest 模式）。
- **KaTeX** + **marked**（公式渲染 + 章节正文 markdown）。
- **next-intl**（8 语言：en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE；URL `[locale]` 段路由 + `generateStaticParams` 预渲染所有 locale 交叉积——历史选型，standalone server 模式下段路由作为预渲染提示保留）。

## 目录结构

```
app/
├── layout.tsx                 # 根布局（pass-through）：next-intl 标准模式，仅 return children
├── page.tsx                   # / → redirect 到 /zh-CN/（默认 locale）
├── _app-shell.tsx             # client 壳：Sidebar 显隐 + ServiceWorkerRegister
├── globals.css                # Tailwind v4 入口 + 全局样式
├── manifest.ts                # PWA manifest（Next.js Metadata API，locale 中立英文）
├── sw.ts                      # Serwist service worker 源
└── [locale]/                  # 所有路由在 [locale] 段下（8 语言交叉积）
    ├── layout.tsx             # locale 布局：<html lang={locale}> + ThemeProvider(design-system) + AppShell + NextIntlClientProvider + generateStaticParams + generateMetadata
    ├── page.tsx               # 首页
    ├── examples/page.tsx      # 例题
    ├── fields/{page,[catId]/page}.tsx       # 电磁场公式
    ├── zikong-formulas/{page,[catId]/page}.tsx  # 自控公式
    └── [subjectId]/[chapterId]/page.tsx     # 大纲章节正文
messages/                      # 8 个 locale 文件（zh-CN 是源，en-US 是英文翻译基准）
├── {zh-CN,en-US,ug-CN,eo,fr-FR,es-ES,it-IT,de-DE}.json
src/
├── config/i18n.ts             # SUPPORTED_LOCALES (8) + DEFAULT_LOCALE + LOCALE_LABELS + withLocale()
├── i18n/request.ts            # getRequestConfig：从 requestLocale（段参数）解析 → import messages/<locale>.json
├── components/                # UI 组件（PageHeader、Header、Sidebar、FormulaCard、LanguageSwitcher 等）
├── data/                      # 数据加载层（server-only，用 Node fs）—— 内容保持源语言（中文），不随 locale 翻译
│   ├── content.ts             # 公式/符号/例题/分类加载（readdirSync/readFileSync）
│   ├── chapters.ts            # 章节正文 markdown 读取
│   ├── formula-registry.ts    # 公式视图注册表（数据驱动；UI 文案已外移到 messages.formulaViews）
│   ├── syllabus.ts            # 大纲结构（TOPIC_TYPES 语义 type 留在数据层；展示文案走 messages.topicTypes）
│   └── types.ts               # 内容类型 schema
├── lib/                       # 渲染工具（katex、text、render、protect-math）
├── page-clients/              # 各页 client 组件（HomeClient、FormulaClient 等）
├── store/                     # Zustand stores
└── styles/                    # 分节 CSS（tokens、page、formula-card 等）
content/                       # 纯 JSON 知识数据 + 章节 markdown
├── fields/{categories,symbols,formulas/*,examples/*}.json
├── zikong/{categories,symbols,formulas/*}.json
├── syllabus/{dianci,zikong}.json
└── chapters/<subject>/*.md
```

## 1. 文件规模上限：400 行

- **所有源文件（`.ts` / `.tsx` / `.css`）单文件不得超过 400 行。** 接近或超出时，须按职责拆分为多个内聚模块（组件、工具、样式分节），而非塞进一个文件。
- **内容数据文件（`content/**/*.json`）** 同样遵守 400 行上限；超出时**按分类拆分**为多文件（参照 `content/fields/formulas/*.json` 与 `content/fields/examples/*.json` 的"每分类一文件"约定），由 `src/data/content.ts` 用 Node `fs.readdirSync` 自动发现整个目录并按 `categories.json` 顺序拼装。
- **明确例外：** `content/*/symbols.json`（符号字典）是全局查表命名空间，被各处公式按 token 引用，不按分类拆分，不受 400 行限制约束。
- 由 `pnpm lint:max-lines`（`scripts/lint/check-file-length.ts`）强制。

## 2. 数据与代码分离

- 知识内容（公式 / 符号 / 例题 / 大纲 / 分类）一律放 `content/`，格式为纯 JSON 或 markdown；`src/` 下只写加载与渲染逻辑，不得内联内容。
- **数据加载用 Node `fs`**（`src/data/content.ts` 的 `readdirSync`/`readFileSync`、`src/data/chapters.ts` 同），在构建时（`next build`）一次性执行。取代了 Vite 时代的 `import.meta.glob`。
- **`src/data/*` 是 server-only**：顶层使用 Node `fs`，只能在 server 代码（`app/` 下的 server component 或 server-only 模块）中被 import。client 组件请通过 props 接收已加载的数据，切勿直接 import 本模块——webpack 会拒绝把 `fs` 打进 client bundle。
- 公式视图配置集中在 `src/data/formula-registry.ts`（`FORMULA_VIEWS` 数组）；新增一个公式科目只需在此加一项。

## 3. 复用优先

- 全宽页页头（返回链接 + 标题 + 右侧控件槽）统一用 `src/components/PageHeader.tsx`，样式在 `src/styles/page.css`；不得在各页重复实现 toolbar。
- 渲染含 `$...$` 行内数学的纯文本用 `src/lib/text.ts` 的 `renderRichText`；需要符号点击弹窗的仍用 `DerivationSteps` 自带版本。

## 4. Standalone server 模式

本项目 `next.config.ts` 用 `output: "standalone"`，产出 `.next/standalone/`（含最小 node server + 依赖），供 Docker 镜像直接运行（`node server.js`）。支持 Server Actions / middleware / ISR。

- 部署形态：Docker compose（service `learn-sciences`），Next.js standalone server 在容器内监听 :3000，经 host port `127.0.0.1:43223` 映射，由 VPS 上 cloudflared systemd 服务路由。
- `[locale]` 段路由 + `generateStaticParams` 仍保留（历史选型，非硬约束），作为路由预渲染提示。
- 部署在根域名下，无 `basePath`——所有内部链接 / 资源路径用根路径。

## 5. PWA / Serwist 约定

- **Serwist**（`@serwist/next` + `@serwist/cli`，injectManifest 模式）取代了 Vite 时代的 `vite-plugin-pwa`。原因：`next-pwa` / `@ducanh2912/next-pwa` 是 webpack-only，破坏 Turbopack（Next 16 默认）。
- service worker 源在 `app/sw.ts`，由 `serwist build`（`serwist.config.js`）编译注入 precache manifest 到 `public/sw.js`。
- **`swDest` 指向 `public/sw.js`**：Next.js standalone 把 `public/` 拷到 `.next/standalone/apps/learn-sciences/public/`，由 standalone server 在 `/sw.js` 提供。
- **KaTeX 字体必须覆盖**：`serwist.config.js` 的 `globPatterns` 显式加了字体扩展名（`woff`/`woff2`/`ttf`/`eot`/`otf`），否则 Serwist 默认扩展名列表会漏掉 `.next/static/media/` 下 60 个 KaTeX 字体文件，离线数学渲染会坏。
- `manifest.webmanifest` 不再显式 precache：它由 Next.js Metadata API（`app/manifest.ts`）生成、运行时在 `/manifest.webmanifest` 提供，SW 的 runtime cache（`@serwist/next/worker` 的 `defaultCache`）会在首次访问时 fetch + cache。
- **主题**：由 `@goddonebianu/design-system/theme-provider` 提供（默认 mist preset）；不再使用自研亮暗主题。旧 `ezt-theme` localStorage 值废弃不再读取，无害可留。

## 6. 构建与提交

- 生产构建由 Docker 完成（`apps/learn-sciences/Dockerfile` 多阶段 build：`pnpm build` = `next build && serwist build` → standalone `.next/standalone/`），由根 `scripts/deploy.sh` 一键驱动（build → push TCR → VPS pull → restart → smoke test）。
- Husky `pre-commit`（在 monorepo root）运行 `lint-staged`（root `.lintstagedrc.json`：`prettier --write` on `*.{ts,tsx,css,json,md}`；eslint 不在 pre-commit 跑，单独 `pnpm lint`）。

## 7. 通用约定

- **React Compiler** 已启用（`reactCompiler: true` in `next.config.ts`）——不要手写 `useMemo`/`useCallback`/`memo()`。
- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**——由 eslint + TypeScript strict 兜底。
- **禁内联 SVG 图标**——统一用 `lucide-react`。
- **禁原生 `confirm()` / `prompt()` / `alert()`**。
- **路径别名** `@/*` → `src/*`（tsconfig paths）。
- **错误处理**：`async/await` + try/catch，或 `.then().catch()`——不留空 catch、不吞异常。

## 环境配置

learn-sciences **不读取任何 `process.env.*`**（已验证），仅消费 Next.js 自带的 `NODE_ENV`（在 `src/page-clients/ServiceWorkerRegister.tsx` 处用于区分 dev/prod SW 注册策略）。无 `src/lib/env.ts`、无 zod 校验、无 `BETTER_AUTH_*` / `DATABASE_URL` / `CRON_SECRET` 等运行时依赖。`apps/learn-sciences/Dockerfile` 只有 `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`，构建与运行均不消费任何业务环境变量——`next build && serwist build` 与 standalone server 不需要业务环境变量。

## 命令速查

```bash
pnpm dev            # next dev
pnpm build          # next build && serwist build → .next/standalone/
pnpm start          # next start
pnpm lint           # eslint
pnpm lint:max-lines # 400 行文件上限检查
pnpm typecheck      # tsc --noEmit
pnpm format         # prettier --check .
pnpm format:fix     # prettier --write .
```
