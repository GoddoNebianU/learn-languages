# LEARN-SCIENCES · 学科学

科学学科学习工具（考纲 + 公式 + 例题，PWA 离线）。技术栈：Next.js 16 App Router（`output: "standalone"`）+ React 19 + TypeScript（strict）+ Tailwind CSS v4（CSS-first `@theme`）+ Zustand v5（store：syllabus）+ Serwist PWA（`@serwist/next` + `@serwist/cli`，injectManifest 模式）+ KaTeX + marked + next-intl（8 语言，**URL `[locale]` 段路由** + `generateStaticParams` 预渲染所有 locale 交叉积——有意分歧，见根 `AGENTS.md`「i18n 共享约定」）。消费 `@goddonebianu/design-system`（theme-provider 提供主题，默认 mist preset）。部署 `sci.lernu.cc`（Docker compose，runbook 见根 [`AGENTS.md`](../../docs/ops/DEPLOYMENT.md)）。**不读取任何 `process.env.*`（已验证）**：仅消费 Next.js 自带的 `NODE_ENV`（在 `src/page-clients/ServiceWorkerRegister.tsx` 处区分 dev/prod SW 注册策略）；Dockerfile 只有 `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`，`next build && serwist build` 与 standalone server 不需要业务环境变量。

## 任务完成流程

每次代码修改完成后，按顺序执行：

```
1. pnpm lint            # eslint
2. pnpm lint:i18n       # AST 死键 + 翻译完整性（8 locale）
3. pnpm lint:max-lines  # 400 行上限
4. pnpm typecheck       # tsc --noEmit
5. pnpm build           # next build && serwist build → .next/standalone/
6. git commit           # 提交改动
```

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。删除/重命名文件时，必须同步更新引用该文件的导入。公共钩子（pre-commit lint-staged）在根 `.husky/`。

## 硬约束

- **文件规模上限 400 行**（强制者:`lint:max-lines`）：所有源文件（`.ts` / `.tsx` / `.css`）单文件不得超过 400 行。接近或超出时按职责拆分，而非塞进一个文件
  - **内容数据文件（`content/**/*.json`）同样 400 行上限**：超出时按分类拆分（参照 `content/fields/formulas/*.json` 与 `content/fields/examples/*.json` 的「每分类一文件」约定），由 `src/data/content.ts` 用 Node `fs.readdirSync` 自动发现整个目录并按 `categories.json` 顺序拼装
  - **明确例外**：`content/*/symbols.json`（符号字典）是全局查表命名空间，被各处公式按 token 引用，不按分类拆分，不受 400 行限制约束
- **数据与代码分离**（⚠ 未强制）：知识内容（公式 / 符号 / 例题 / 大纲 / 分类）一律放 `content/`（纯 JSON 或 markdown）；`src/` 下只写加载与渲染逻辑，不得内联内容
- **`src/data/*` 是 server-only**（⚠ 未强制）：顶层使用 Node `fs`（`readdirSync`/`readFileSync`），只能在 server 代码（`app/` 下的 server component 或 server-only 模块）中被 import。client 组件请通过 props 接收已加载的数据，切勿直接 import 本模块——webpack 会拒绝把 `fs` 打进 client bundle
- **数据加载在构建时一次性执行**（⚠ 未强制，`next build`）

## 架构不变量

### Standalone server 模式

`next.config.ts` 用 `output: "standalone"`，产出 `.next/standalone/`（含最小 node server + 依赖），供 Docker 镜像直接运行（`node server.js`）。支持 Server Actions / middleware / ISR。

- 部署形态：Docker compose（service `learn-sciences`），Next.js standalone server 在容器内监听 :3000，经 host port `127.0.0.1:43223` 映射，由 VPS 上 cloudflared systemd 服务路由
- `[locale]` 段路由 + `generateStaticParams` 保留（非硬约束），作为路由预渲染提示
- 部署在根域名下，无 `basePath`——所有内部链接 / 资源路径用根路径

### PWA / Serwist 约定

- **Serwist**（`@serwist/next` + `@serwist/cli`，injectManifest 模式）：`next-pwa` / `@ducanh2912/next-pwa` 是 webpack-only，破坏 Turbopack（Next 16 默认）
- service worker 源在 `app/sw.ts`，由 `serwist build`（`serwist.config.js`）编译注入 precache manifest 到 `public/sw.js`
- **`swDest` 指向 `public/sw.js`**：Next.js standalone 把 `public/` 拷到 `.next/standalone/apps/learn-sciences/public/`，由 standalone server 在 `/sw.js` 提供
- **KaTeX 字体必须覆盖**：`serwist.config.js` 的 `globPatterns` 显式加了字体扩展名（`woff`/`woff2`/`ttf`/`eot`/`otf`），否则 Serwist 默认扩展名列表会漏掉 `.next/static/media/` 下 60 个 KaTeX 字体文件，离线数学渲染会坏
- `manifest.webmanifest` 不再显式 precache：它由 Next.js Metadata API（`app/manifest.ts`）生成、运行时在 `/manifest.webmanifest` 提供，SW 的 runtime cache（`@serwist/next/worker` 的 `defaultCache`）会在首次访问时 fetch + cache
- **主题**：统一走 `@goddonebianu/design-system/theme-provider`（默认 mist preset），不维护自研主题体系

### 数据层

- 公式视图配置集中在 `src/data/formula-registry.ts`（`FORMULA_VIEWS` 数组）；新增一个公式科目只需在此加一项。数据驱动：UI 文案已外移到 `messages.formulaViews`，`TOPIC_TYPES` 语义 type 留在数据层、展示文案走 `messages.topicTypes`
- 内容保持源语言（中文），不随 locale 翻译（`content/` 下所有数据）

## 共享工具清单

- **`PageHeader`**（`src/components/PageHeader.tsx`，样式在 `src/styles/page.css`）：全宽页页头（返回链接 + 标题 + 右侧控件槽）统一入口，不得在各页重复实现 toolbar
- **`renderRichText`**（`src/lib/text.ts`）：渲染含 `$...$` 行内数学的纯文本；需要符号点击弹窗用 `DerivationSteps` 自带版本

## 查找指引

| 任务                          | 位置                                                    | 说明                                                                      |
| ----------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| 根布局                        | `app/layout.tsx`                                        | pass-through（next-intl 标准模式，仅 return children）                    |
| 客户端壳                      | `app/_app-shell.tsx`                                    | Sidebar 显隐 + ServiceWorkerRegister                                      |
| 首页                          | `app/page.tsx`                                          | → redirect 到 `/zh-CN/`（默认 locale）                                    |
| 例题 / 电磁场公式 / 自控公式  | `app/[locale]/examples/`、`fields/`、`zikong-formulas/` | 各含 `[catId]` 动态段                                                     |
| 大纲章节正文                  | `app/[locale]/[subjectId]/[chapterId]/page.tsx`         | markdown 章节                                                             |
| PWA manifest / service worker | `app/manifest.ts` / `app/sw.ts`                         | Metadata API + Serwist 源                                                 |
| locale 配置                   | `src/config/i18n.ts`                                    | `SUPPORTED_LOCALES` + `DEFAULT_LOCALE` + `LOCALE_LABELS` + `withLocale()` |
| 数据加载层                    | `src/data/`                                             | server-only，Node fs 读取 content/                                        |
| 渲染工具                      | `src/lib/`                                              | katex、text、render、protect-math                                         |
| 各页 client 组件              | `src/page-clients/`                                     | HomeClient、FormulaClient 等                                              |
| Zustand stores                | `src/store/`                                            | 当前 syllabus                                                             |
| 分节 CSS                      | `src/styles/`                                           | tokens、page、formula-card 等                                             |
| 知识内容数据                  | `content/`                                              | 纯 JSON + 章节 markdown（源语言中文）                                     |

## 命令

<!-- generated:commands -->

| 命令             | 执行                                                      |
| ---------------- | --------------------------------------------------------- |
| `dev`            | `next dev`                                                |
| `build`          | `next build && serwist build`                             |
| `start`          | `next start`                                              |
| `lint`           | `eslint`                                                  |
| `lint:max-lines` | `tsx ../../scripts/lint/check-file-length.ts`             |
| `lint:i18n`      | `tsx ../../scripts/lint/find-unused-i18n-keys.ts --check` |
| `typecheck`      | `tsc --noEmit`                                            |
| `format`         | `prettier --check .`                                      |
| `format:fix`     | `prettier --write .`                                      |

<!-- /generated:commands -->

## 维护

| 你改了                  | 必须同步                                       |
| ----------------------- | ---------------------------------------------- |
| Serwist / PWA 配置      | 「架构不变量 · PWA / Serwist 约定」            |
| 数据加载 / 新增公式科目 | 「架构不变量 · 数据层」+ `formula-registry.ts` |
| 新增页面                | 「查找指引」表                                 |
| 新增/删除 lint          | 「任务完成流程」                               |

通用工程纪律（禁 as any / React Compiler / 内联 SVG / `confirm()` 等）见根 `AGENTS.md`「通用代码纪律」；i18n 分歧说明见根 `AGENTS.md`「i18n 共享约定」；design-system 接线见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。
