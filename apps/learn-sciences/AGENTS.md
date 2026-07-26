# AGENTS.md — 项目协作约定

本文件为所有参与者（含 AI 代理）记录本仓库的工程约定。改动代码前请先遵守此处规则。

## 技术栈

- **框架**：Next.js 16 App Router，`output: "export"` 静态导出（部署 GitHub Pages）。
- **React 19** + **TypeScript**（strict）+ **Tailwind CSS v4**（PostCSS `@tailwindcss/postcss`，CSS-first `@theme`）。
- **Zustand v5**（多 store：theme / progress / favorite / memorize / syllabus）。
- **Serwist** PWA（`@serwist/next` + `@serwist/cli`，injectManifest 模式）。
- **KaTeX** + **marked**（公式渲染 + 章节正文 markdown）。
- 无 i18n（纯中文）。

## 目录结构

```
app/
├── layout.tsx                 # 根布局（server）：anti-FUIT 脚本 + 构建期加载 chaptersIndex
├── _app-shell.tsx             # client 壳：Sidebar 显隐 + store 初始化 + ServiceWorkerRegister
├── globals.css                # Tailwind v4 入口 + 全局样式
├── manifest.ts                # PWA manifest（Next.js Metadata API）
├── sw.ts                      # Serwist service worker 源
├── page.tsx                   # / 首页
├── fields/{page,[catId]/page}.tsx       # 电磁场公式
├── modian-formulas/{page,[catId]/page}.tsx  # 模电公式
├── examples/page.tsx          # 例题
├── memorize/page.tsx          # 记忆卡
├── stats/page.tsx             # 学习统计
└── [subjectId]/[chapterId]/page.tsx     # 大纲章节正文
src/
├── components/                # UI 组件（PageHeader、Header、Sidebar、FormulaCard 等）
├── data/                      # 数据加载层（server-only，用 Node fs）
│   ├── content.ts             # 公式/符号/例题/分类加载（readdirSync/readFileSync）
│   ├── chapters.ts            # 章节正文 markdown 读取
│   ├── formula-registry.ts    # 公式视图注册表（数据驱动）
│   ├── syllabus.ts            # 大纲结构
│   └── types.ts               # 内容类型 schema
├── lib/                       # 渲染工具（katex、text、render、protect-math）
├── page-clients/              # 各页 client 组件（HomeClient、FormulaClient 等）
├── store/                     # Zustand stores
└── styles/                    # 分节 CSS（tokens、page、formula-card 等）
content/                       # 纯 JSON 知识数据 + 章节 markdown
├── fields/{categories,symbols,formulas/*,examples/*}.json
├── modian/{categories,symbols,formulas/*}.json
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

## 4. 静态导出约束（重要）

本项目 `next.config.ts` 用 `output: "export"`，产出 `out/` 静态 HTML 部署到 GitHub Pages。由此带来硬约束：

- **不支持** Server Actions、middleware、`rewrites`/`redirects`/`headers`、ISR、Image Optimization、默认 loader。
- 所有动态路由段（`[subjectId]`、`[chapterId]`、`[catId]`）**必须** export `generateStaticParams` 返回全部预渲染路径。
- `basePath: "/electronics-exam-syllabus"`（GitHub Pages 子路径）——所有内部链接 / 资源路径都会被自动拼前缀；`serwist.config.js` 里的 precache entries 也要带此前缀。
- `trailingSlash: true`（生成 `/route/index.html`，GitHub Pages 友好）。
- `images.unoptimized: true`（静态导出不支持默认 Image Optimization）。

## 5. PWA / Serwist 约定

- **Serwist**（`@serwist/next` + `@serwist/cli`，injectManifest 模式）取代了 Vite 时代的 `vite-plugin-pwa`。原因：`next-pwa` / `@ducanh2912/next-pwa` 是 webpack-only，破坏 Turbopack（Next 16 默认）。
- service worker 源在 `app/sw.ts`，由 `serwist build`（`serwist.config.js`）编译注入 precache manifest 到 `out/sw.js`。
- **`swDest` 指向 `out/sw.js`**（不是 `public/sw.js`）：`next build` 先把 `public/` 拷到 `out/` 后才跑 serwist build，若写 `public/sw.js` 则产物不在 `out/` 里，部署后 SW 404。
- **KaTeX 字体必须覆盖**：`serwist.config.js` 的 `globPatterns` 显式加了字体扩展名（`woff`/`woff2`/`ttf`/`eot`/`otf`），否则 Serwist 默认扩展名列表会漏掉 `.next/static/media/` 下 60 个 KaTeX 字体文件，离线数学渲染会坏。
- `additionalPrecacheEntries` 显式补 `manifest.webmanifest`（非 HTML，被 `precachePrerendered` 漏掉）。
- **localStorage key 不可改动**：`ezt-theme`（主题）+ 各 store 的 key（progress / favorite / memorize）是用户学习进度数据，改名即丢数据。`app/layout.tsx` 的 anti-FUIT 脚本同步读 `ezt-theme`。

## 6. Push 前必须本地 build 通过

- **`git push` 之前必须运行 `pnpm build` 确认通过**（`next build && serwist build` 两段都绿，产 `out/`）。build 报错时不得 push。
- 原因：仓库配置了 GitHub Actions 自动部署到 GitHub Pages（`.github/workflows/deploy.yml`），push 到 `main` 后 CI 会 `pnpm install --frozen-lockfile && pnpm build`，再 `upload-pages-artifact path: out` 部署。本地 build 不过 = CI 也不过 = 线上拿不到新代码。
- Husky `pre-commit` 运行 `lint-staged`（eslint on `*.{ts,tsx}`，prettier --check on `*.{ts,tsx,css,json,md}`）。

## 7. 通用约定

- **React Compiler** 已启用（`reactCompiler: true` in `next.config.ts`）——不要手写 `useMemo`/`useCallback`/`memo()`。
- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**——由 eslint + TypeScript strict 兜底。
- **禁内联 SVG 图标**——统一用 `lucide-react`。
- **禁原生 `confirm()` / `prompt()` / `alert()`**。
- **路径别名** `@/*` → `src/*`（tsconfig paths）。
- **错误处理**：`async/await` + try/catch，或 `.then().catch()`——不留空 catch、不吞异常。

## 命令速查

```bash
pnpm dev            # next dev
pnpm build          # next build && serwist build → out/
pnpm start          # next start（本地预览静态导出用 npx serve out 更准确）
pnpm lint           # eslint
pnpm lint:max-lines # 400 行文件上限检查
pnpm typecheck      # tsc --noEmit
pnpm format         # prettier --check .
pnpm format:fix     # prettier --write .
```
