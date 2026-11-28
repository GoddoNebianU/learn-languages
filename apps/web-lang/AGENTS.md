# @lernu/web-lang · 语言学习

lang.lernu.cc 的 Vite 8 + React 19 + TanStack Router/Query SPA。所有数据来自 `apps/server` 的 `lang` host：内部 RPC `/api/lang/actions/:name`、课程只读端点、AI SSE。

## 目录

```
src/
├── routes/                 # TanStack 路由（_learn / _account / _auth 布局）
├── features/               # 按业务切片：decks/cards/courses/memorize/dictionary/translator/text-speaker/lesson/profile/settings
├── components/{ui,layout,follow,settings}
├── hooks/                  # use-audio-player / use-explain-stream / use-dictionary-lookup
├── lib/{api,action-raw,i18n,config,...}
├── data/grammar/           # 语法 JSON
├── locales/{en-US,zh-CN}.json
└── public/                 # 字体、字母表 JSON、课程插图
```

## 数据与认证

- `src/lib/api.ts` 是唯一 HTTP 层：`callAction`（标准 envelope）、`callRawAction`（兼容裸值）、`getSession`、`getCapabilities`、课程 fetcher。禁止在组件里散写 `fetch`。
- 外部响应先用 Zod 校验再进 UI。
- session 来自 `GET /api/session`；capabilities 来自 `GET /api/lang/capabilities`；未登录操作统一走 `useAuthToast` → 宿主登录。
- AI：翻译/词典/IPA/TTS 经 action；讲解流用 `useExplainStream` → `POST /api/ai/explain/stream`（同源 cookie）。

## UI 约束

- 设计系统原语 + `cn`；图标只用 lucide-react。
- 文件 ≤400 行；复杂页面拆到 `features/<domain>/{components,hooks}`。
- 课程/语法内容的 RTL（老维文）沿用 `dir="rtl"` + `.font-ug`。
- 不手写 `useMemo` / `useCallback` / `memo`（React Compiler）。
- 语言仅 `en-US` / `zh-CN`；key 必须两套齐全，插值 `{{value}}`。

## 硬约束

- 数据请求只经 `src/lib/api.ts`（强制者:`bun run typecheck`）
- 文件 ≤400 行；禁 `as any` / `@ts-ignore` / 内联 SVG / 手写 `useMemo`（⚠ 未强制）

## 命令

<!-- generated:commands -->

| 命令        | 执行                               |
| ----------- | ---------------------------------- |
| `dev`       | `vite --host 0.0.0.0 --port 43231` |
| `build`     | `tsc --noEmit && vite build`       |
| `preview`   | `vite preview`                     |
| `typecheck` | `tsc --noEmit`                     |

<!-- /generated:commands -->

```bash
bun run dev        # vite --port 43231
bun run typecheck
bun run build      # tsc --noEmit && vite build
```

dev 访问 `http://lang.dev.lernu.cc:43231`。

## 维护

| 你改了             | 必须同步                                            |
| ------------------ | --------------------------------------------------- |
| 路由 / 页面        | 本文件「目录」                                      |
| API 调用或数据形状 | 本文件「数据与认证」+ `apps/server/AGENTS.md`       |
| i18n key           | `src/locales/en-US.json` + `src/locales/zh-CN.json` |
