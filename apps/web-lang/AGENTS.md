# @lernu/web-lang · 语言学习 + 认证

Vite 8 + React 19 + TanStack Router/Query 单页应用。所有数据来自同源的 `apps/server`：认证 `/api/auth/*`、内部 RPC `/api/lang/actions/:name`、课程只读端点、AI SSE。登录 / 注册 / 找回密码 / 重置密码 / 登出页面也在这里。

## 目录

```
src/
├── routes/                 # TanStack 路由（_learn / _account / _auth + 认证页）
├── features/               # 按业务切片：decks/cards/courses/memorize/dictionary/translator/text-speaker/lesson/profile/settings
├── components/{ui,layout,follow,settings}
├── hooks/                  # use-audio-player / use-explain-stream / use-dictionary-lookup
├── lib/{api,i18n,config,...}
├── data/grammar/           # 语法 JSON
├── locales/{en-US,zh-CN}.json
└── public/                 # 字体、字母表 JSON、课程插图
```

## 数据与认证

- `src/lib/api.ts` 是唯一 HTTP 层：`callAction`（标准 envelope）、`callRawAction`（兼容裸值）、`getSession`、`getCapabilities`、课程 fetcher。禁止在组件里散写 `fetch`。
- 外部响应先用 Zod 校验再进 UI。
- session 来自 `GET /api/session`；capabilities 来自 `GET /api/lang/capabilities`；未登录操作统一走 `useAuthToast` → 同源 `/login`。
- 认证页在 `src/routes/{login,signup,forgot-password,reset-password,logout}.tsx`；`redirect` 参数经 `src/lib/safe-redirect.ts` 校验，只允许站内相对路径或同 origin 绝对 URL。
- `src/lib/auth-client.ts` 是唯一 better-auth 客户端；默认同源，`VITE_BETTER_AUTH_URL` 仅用于指向其他部署。

## UI 约束

- 设计系统原语 + `cn`；图标与通用代码硬约束见根 `AGENTS.md`「通用代码纪律」。
- 复杂页面拆到 `features/<domain>/{components,hooks}`（文件长度上限见 L0「通用代码纪律」）。
- 课程/语法内容的 RTL（老维文）沿用 `dir="rtl"` + `.font-ug`。
- i18n 规则见根 `AGENTS.md`「i18n」；本 app 文案在 `src/locales/en-US.json` / `src/locales/zh-CN.json`。

## 硬约束

- 数据请求只经 `src/lib/api.ts`（强制者:`bun run typecheck`）
- `authClient` 只从 `src/lib/auth-client.ts` 导入（强制者:`bun run typecheck`）

## 命令

<!-- generated:commands -->

| 命令        | 执行                               |
| ----------- | ---------------------------------- |
| `dev`       | `vite --host 0.0.0.0 --port 43231` |
| `build`     | `tsc --noEmit && vite build`       |
| `preview`   | `vite preview`                     |
| `typecheck` | `tsc --noEmit`                     |

<!-- /generated:commands -->

## 维护

| 你改了             | 必须同步                                            |
| ------------------ | --------------------------------------------------- |
| 路由 / 页面        | 本文件「目录」                                      |
| API 调用或数据形状 | 本文件「数据与认证」+ `apps/server/AGENTS.md`       |
| 认证流程           | 本文件「数据与认证」+ 根 `AGENTS.md`「认证」        |
| i18n key           | `src/locales/en-US.json` + `src/locales/zh-CN.json` |
