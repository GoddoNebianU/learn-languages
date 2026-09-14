# LEARN-EVERYTHING · 学一切

lernu.cc 根域名门户（品牌「学一切」/「Learn Everything」），**身兼两职**：(1) 入口索引站——四张卡片指向四个子域名学习项目；(2) **中心认证宿主（SSO host）**——唯一拥有 better-auth auth schema DDL 的一端，注册/登录/邮件验证/忘记密码/登出全在此。技术栈：Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS v4 + next-intl（8 语言，cookie-based）+ Prisma 7（仅 `auth` schema）+ better-auth + nodemailer + Zod v4。消费 `@goddonebianu/design-system` 与 `@lernu/shared-business`。部署 `lernu.cc`（Docker compose，runbook 见根 [`AGENTS.md`](../../docs/ops/DEPLOYMENT.md)）。

| 子站   | 子域名           | 项目仓库        |
| ------ | ---------------- | --------------- |
| 学语言 | `lang.lernu.cc`  | learn-languages |
| 学音乐 | `music.lernu.cc` | learn-music     |
| 学科学 | `sci.lernu.cc`   | learn-sciences  |
| 学一起 | `room.lernu.cc`  | learn-together  |

卡片链接是**跨子域的外部链接**（`https://lang.lernu.cc` 等），用原生 `<a>`（不是 `next/link`），同标签页导航。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

| #   | 命令                          | 作用                                                                                   |
| --- | ----------------------------- | -------------------------------------------------------------------------------------- |
| 1   | `pnpm lint`                   | 代码质量                                                                               |
| 2   | `pnpm lint:auth`              | 认证守卫检查（所有 server action 须有 getSession/requireUserId，或 `// @public` 豁免） |
| 3   | `pnpm lint:auth-schema-drift` | auth schema 漂移自检（确保本地 mirror 与 DB 一致）                                     |
| 4   | `pnpm lint:i18n`              | i18n 死键 + 翻译完整性检查                                                             |
| 5   | `pnpm lint:max-lines`         | 文件行数检查                                                                           |
| 6   | `pnpm typecheck`              | 类型检查                                                                               |
| 7   | `pnpm build`                  | 构建验证                                                                               |
| 8   | `git commit`                  | 提交改动                                                                               |

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。删除/重命名文件时，必须同步更新引用该文件的测试和导入。公共钩子（pre-commit lint-staged、pre-push drift 守卫 + 文档校验）在根 `.husky/`，文档体系规范见 [`docs/standards/AGENTS-SYSTEM.md`](../../docs/standards/AGENTS-SYSTEM.md)。

## 硬约束

- **auth schema DDL 唯一由此仓库推**（强制者:`lint:auth-schema-drift`）：`prisma/schema.prisma` 的 `datasource.schemas = ["auth"]`，含 4 个 better-auth 身份模型（User/Session/Account/Verification）+ AuthEvent 审计表。learn-languages / learn-together 是消费者，只镜像只读，绝不推 auth DDL（漂移守卫见 [`@lernu/auth-tooling`](../../packages/auth-tooling/AGENTS.md)）
- **SMTP 经 env，非 DB**（⚠ 未强制）：邮件凭证（host/port/secure/user/pass/from）是静态环境变量 `SMTP_*`，由 `src/lib/env.ts` zod 校验（`SMTP_PORT` coerce number、`SMTP_SECURE` string→boolean）。改 SMTP 需 redeploy。transporter 是 module 级单例懒加载，无热改机制
- **登录入口唯一在 `lernu.cc`**（⚠ 未强制）：消费者无登录页。子域跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`，宿主 `src/lib/safe-subdomain-redirect.ts` 的 `getSafeSubdomainRedirectPath` 只放行三 origin（exact set，不 wildcard）。跨子域回流必须 `window.location.href`（不是 `router.push`），见 `src/lib/navigate-safe-redirect.ts`
- **`useSecureCookies` 显式钉死**（⚠ 未强制） `NODE_ENV === "production"`：不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，否则 dev http / prod https 不对称会让 cookie 名 `__Secure-` 前缀错位，消费者读不到宿主 cookie
- **IP 限流是 best-effort**（⚠ 未强制，`src/lib/ip-limiter.ts`）：单实例内存计数，多实例部署可被绕过。真共享存储限流（Redis/Upstash）是 separate scope。注释里写明此约束
- **`BETTER_AUTH_SECRET` per-environment**（强制者:根 `check-invariants`）：dev `.env` 一组、prod `.env.production` 一组，与两消费者同值。不一致则 SSO token 跨 app 解析失败

## 架构不变量

- **跨子域 cookie**：`src/lib/auth/index.ts` 配 `advanced.crossSubDomainCookies: { enabled: true, domain: "lernu.cc" }` + `trustedOrigins` 调 `@lernu/auth-tooling/sso-origins` 的 `resolveTrustedOrigins()`（单一来源，含 prod + dev origin，NODE_ENV 守卫）。session cookie 名两端必须一致
- **AuthEvent 审计**：`src/modules/auth-event/` 写宿主端审计（signup/login/logout/email-verify/forgot-pw 等）。better-auth `databaseHooks.user/session.create.after` 自动写；`recordAuthEvent` 是 plain async（非 `"use server"`），DB 失败只 log 不阻断 auth 流程
- **登出在宿主执行**（RFC 6265）：子域无法清父域 `.lernu.cc` cookie，消费者 Navbar 直接跳本仓库 `/logout`。本仓库 `/logout` 服务端 `auth.api.signOut`（作废共享 DB 里的 session 行）+ 记录 AuthEvent + `redirect("/login?redirect=...")`

## 关键业务规则

- **i18n（cookie-based，8 语言，机制见根 `AGENTS.md`「i18n 共享约定」）**：Locale 从 `locale` cookie 解析（首次访问由 `proxy.ts` 按 Accept-Language 检测并设置）。Client 组件 `useTranslations('Namespace')`，Server 组件 `getTranslations('Namespace')`。切换语言经 `LanguageSwitcher` dropdown → 写 `document.cookie` + `window.location.reload()`
- **i18n lint 维护**：`pnpm lint:i18n` 本地任务流程强制（任何回归 exit 1；monorepo 无 CI）。新增的合法未用键：`pnpm tsx scripts/lint/find-unused-i18n-keys.ts --update-baseline` 加入 `i18n-unused-baseline.json`；清理确认无用的键：`--delete-unused`（从所有 locale 删除 + 清空 baseline）；基线里的键若已重新被使用（stale），lint 会提示，跑 `--update-baseline` 收缩基线
- **Card/shadow 布局**：卡片用 `<Card variant="default" padding="lg">`（whisper 边 + 静止态 `shadow-primary` 纸卡）+ clickable hover 升 `shadow-lg` 并上浮（`hover:-translate-y-0.5`）；header 用 `<Container>` + `shadow-sm` + `bg-card`；页面外层背景用 `bg-background-secondary`（让 card 浮起来）；内容宽度用 `<Container size="2xl" padding="sm">`（Card 默认行为真源见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)「组件默认行为记录」）
- **metadata 静态导出**：`app/layout.tsx` 的 `export const metadata` 是静态的（英文 SEO 基线，品牌名「Learn Everything」），`NEXT_PUBLIC_BASE_URL` 控制 `metadataBase`（默认 `https://lernu.cc`）。Locale 不影响 metadata——门户内容文案的本地化由 `page.tsx` 内的 `t()` 负责
- **路径别名** `@/*` → `./src/*`；page 组件 **default export**，lib/组件工具 **named export**
- **子站接入 checklist**（新增子站时）：
  1. 在 `app/page.tsx` 的 `PROJECTS` 数组加一项：`{ href, titleKey, descKey, icon }`
  2. 在**所有 8 个** `messages/*.json` 的 `home` 命名空间同时加 `titleKey` / `descKey` 两个键（`lint:i18n` 强制全 locale 完整）
  3. `icon` 从 `lucide-react` 选一个语义匹配的
  4. 若新子站是 auth 消费者，把它的 origin 加进 `src/lib/auth/index.ts` 的 `trustedOrigins` + `src/lib/safe-subdomain-redirect.ts` 的放行 origin 集合
  5. 跑 `pnpm lint:i18n && pnpm lint:auth && pnpm build` 验证

## 共享工具清单

- **`getSafeSubdomainRedirectPath`**（`src/lib/safe-subdomain-redirect.ts`）：登录回流只放行三 origin
- **`navigateSafeRedirect`**（`src/lib/navigate-safe-redirect.ts`）：跨子域回流用 `window.location.href`
- **`AuthFormShell`**（`src/components/AuthFormShell.tsx`）：认证表单共用壳
- **`LanguageSwitcher`**：8 locale 下拉（header right）

## 查找指引

| 任务                     | 位置                             | 说明                                                                  |
| ------------------------ | -------------------------------- | --------------------------------------------------------------------- |
| 改认证实例               | `src/lib/auth/index.ts`          | 宿主 betterAuth 实例（SSO triple + plugins + hooks + trustedOrigins） |
| 改客户端 auth            | `src/lib/auth/auth-client.ts`    | `createAuthClient`（react + usernameClient plugin）                   |
| 改邮件发送               | `src/lib/email/`                 | nodemailer transporter + sendEmail（SMTP_* env，无热改）              |
| 加/改环境变量            | `src/lib/env.ts`                 | zod 校验 DATABASE_URL / BETTER_AUTH_* / SMTP_* / NODE_ENV             |
| 改认证页面               | `app/(auth)/*`                   | login / signup / logout / forgot-password / reset-password            |
| 改 better-auth HTTP 入口 | `app/api/auth/[...all]/route.ts` | `toNextJsHandler`                                                     |
| 改 locale 检测           | `proxy.ts`（根）                 | Accept-Language → locale cookie                                       |
| 改审计写入               | `src/modules/auth-event/`        | `recordAuthEvent`                                                     |
| 改落地页                 | `app/page.tsx`                   | hero + 4 张子站卡片（`PROJECTS` 数组）                                |

## 命令

<!-- generated:commands -->

| 命令                     | 执行                                                            |
| ------------------------ | --------------------------------------------------------------- |
| `dev`                    | `next dev`                                                      |
| `build`                  | `next build`                                                    |
| `start`                  | `next start`                                                    |
| `lint`                   | `eslint`                                                        |
| `lint:auth`              | `tsx scripts/lint/check-auth.ts`                                |
| `lint:max-lines`         | `tsx ../../scripts/lint/check-file-length.ts`                   |
| `lint:i18n`              | `tsx ../../scripts/lint/find-unused-i18n-keys.ts --check`       |
| `lint:auth-schema-drift` | `tsx scripts/lint/check-auth-schema-drift.ts`                   |
| `typecheck`              | `tsc --noEmit`                                                  |
| `format`                 | `prettier --check .`                                            |
| `format:fix`             | `prettier --write .`                                            |
| `postinstall`            | `prisma generate`                                               |
| `db:push`                | `prisma db push`                                                |
| `db:push-safe`           | `tsx scripts/lint/check-auth-schema-drift.ts && prisma db push` |

<!-- /generated:commands -->

非显然语义：`lint:auth` 扫描所有 server action 须有 getSession/requireUserId（`// @public` 豁免公开函数）；`lint:max-lines` 上限 400 行；schema 推送只用 `pnpm db:push-safe`（drift 守卫在前），`pnpm db:push` 无守卫慎用。

## 部署

Docker compose（service `learn-everything`，根域名 `lernu.cc`）→ TCR 镜像（`registry.example.com/lernu/learn-everything:latest`）→ `scripts/deploy.sh` 一键部署。域名经 VPS 上的 cloudflared systemd 服务（remotely-managed 模式，ingress 在 CF Dashboard）路由到 `127.0.0.1:43220`。**必需环境变量**（见 `.env.example`）：`DATABASE_URL`（共享 Postgres）、`BETTER_AUTH_SECRET`、`BETTER_AUTH_URL`（`https://lernu.cc`）、`SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM`。`NEXT_PUBLIC_BASE_URL` 可选（默认 `https://lernu.cc`）。改 `BETTER_AUTH_SECRET` 必须同步改两消费者（learn-languages / learn-together）的同环境值，否则 SSO token 跨 app 解析失败。完整部署/更新/rollback runbook 见 [`docs/ops/DEPLOYMENT.md`](../../docs/ops/DEPLOYMENT.md)。

## 维护

| 你改了                  | 必须同步                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------- |
| auth 实例 / SSO 配置    | 「硬约束」+「架构不变量」+ 根 `AGENTS.md`「SSO 架构」                              |
| 新增子站                | 「关键业务规则」checklist                                                          |
| 新增/删除 lint          | 「任务完成流程」表                                                                 |
| schema 变更（auth DDL） | 「硬约束」+ 两消费者的 auth 镜像 + 根「SSO 架构」                                  |
| 环境变量增删            | 「部署」+ [`docs/ops/DEPLOYMENT.md`](../../docs/ops/DEPLOYMENT.md)「env 文件体系」 |

通用工程纪律（禁 as any / React Compiler / 内联 SVG 等）见根 `AGENTS.md`「通用代码纪律」；design-system 接线见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。
