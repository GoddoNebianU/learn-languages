# @lernu/web-lernu · 登录网关

lernu.cc 根域的 Vite 8 + React 19 + TanStack Router SPA：登录、注册、邮箱验证提示、忘记密码、重置密码、登出。唯一后端是 `apps/server` 的 `lernu` host，所有请求同源（dev 经 Vite `/api` 代理）。

## 目录

```
src/
├── main.tsx / router.tsx / providers.tsx
├── routes/{login,signup,forgot-password,reset-password,logout,index}.tsx
├── components/{auth-layout,language-switcher,status-message}.tsx
├── lib/{auth-client,auth-error-message,auth-error-text,safe-redirect,messages}.ts
└── locales/{en-US,zh-CN}.json
```

## 约束

- 认证调用只用 `better-auth/react` 的 `authClient`（`usernameClient` 插件）；`baseURL` 默认同源。
- 错误文案在 `auth-error-text.ts` 统一映射；页面不硬编码英文。
- `redirect` 参数必须经 `safe-redirect.ts` 白名单校验（只放行 `*.lernu.cc`）。
- 登出：`POST /api/logout`（宿主清除 `.lernu.cc` cookie）后回 `/login`。
- 语言：`@lernu/i18n`，仅 `en-US` / `zh-CN`；`LanguageSwitcher` 写 cookie 后 reload。

## 硬约束

- `authClient` 只从 `src/lib/auth-client.ts` 导入（强制者:`bun run typecheck`）
- 文件 ≤400 行；禁 `as any` / `@ts-ignore` / 内联 SVG / 手写 `useMemo`（⚠ 未强制）

## 命令

<!-- generated:commands -->

| 命令        | 执行                               |
| ----------- | ---------------------------------- |
| `dev`       | `vite --host 0.0.0.0 --port 43230` |
| `build`     | `tsc --noEmit && vite build`       |
| `preview`   | `vite preview`                     |
| `typecheck` | `tsc --noEmit`                     |

<!-- /generated:commands -->

```bash
bun run dev        # vite --port 43230
bun run typecheck
bun run build      # tsc --noEmit && vite build
```

dev 访问 `http://dev.lernu.cc:43230`；`/api` 代理到 `http://dev.lernu.cc:43220`。

## 维护

| 你改了             | 必须同步                                            |
| ------------------ | --------------------------------------------------- |
| 路由 / 页面        | 本文件「目录」                                      |
| API 调用或数据形状 | 本文件「数据与认证」+ `apps/server/AGENTS.md`       |
| i18n key           | `src/locales/en-US.json` + `src/locales/zh-CN.json` |
