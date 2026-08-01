# 学一切 · LERNU.CC

lernu.cc（品牌名「学一切」/「Learn Everything」）是一个根域名门户（同时是中心认证宿主）+ 四个独立学习项目 + 一个共享 UI 包的家。本文件是 **workspace 层的工作契约与索引**：跨项目的通用原则、技术栈差异速查、共享资源说明。各项目的特定约束（业务规则、数据库、认证、i18n、美学等）在各自 `AGENTS.md` 里——**动手某项目前先读该项目的 AGENTS.md**。

> 根目录 AGENTS.md 是「宪法」，各项目 AGENTS.md 是「地方法」。冲突时，在该项目内部以地方法优先。

## 仓库拓扑

- 根目录（`/`）**不是** git repo，仅作容器与共享文档的家。
- 一个门户项目 + 四个学习项目各自是**独立 git repo**（独立 remote、独立历史、独立 issue/PR）。
- 共享 UI 包 `@goddonebianu/design-system` 是**独立 git repo**，源码已迁入 + 解耦完成；四项目（learn-everything / learn-languages / learn-music / learn-sciences / learn-together）均通过 **git URL 依赖（跟踪 `main` 分支 HEAD）**消费。详见「共享资源」。
- `.omo/` 是规划工作目录（prometheus planner 产物），不属于任何项目，执行后可清。

```
lernu.cc/
├── AGENTS.md              # 本文件（workspace 宪法 + 索引）
├── learn-everything/      # 独立 git repo · 根域名门户（学一切）+ 中心认证宿主
├── learn-languages/       # 独立 git repo · 主项目（学语言）· auth 消费者
├── learn-music/           # 独立 git repo（学音乐）
├── learn-sciences/        # 独立 git repo（学科学）
├── learn-together/        # 独立 git repo（学一起 / 自习室）· auth 消费者
├── design-system/         # @goddonebianu/design-system 共享包 repo（各项目均通过 git URL 消费）
└── .omo/                  # 规划工作目录（drafts/plans/evidence）
```

## 项目索引

| 项目 | 路径 | 定位 | 技术栈要点 | 详细约定 |
|---|---|---|---|---|
| **learn-everything** | `learn-everything/` | 根域名门户（学一切）· 入口索引站 · **中心认证宿主** | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Prisma 7 · better-auth · nodemailer | [`learn-everything/AGENTS.md`](./learn-everything/AGENTS.md) |
| **learn-languages** | `learn-languages/` | 全栈语言学习平台 · 学语言（AI 翻译/词典/TTS/课程/牌组）· auth 消费者 | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · better-auth（消费者）· Prisma 7 · Zod v4 | [`learn-languages/AGENTS.md`](./learn-languages/AGENTS.md) |
| **learn-music** | `learn-music/` | 音乐学习工具 · 学音乐（耳训 + 音高检测 + 竖笛指法） | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Zustand v5 | [`learn-music/AGENTS.md`](./learn-music/AGENTS.md) |
| **learn-sciences** | `learn-sciences/` | 科学学科学习工具 · 学科学（考纲 + 公式 + 例题，PWA 离线） | Next.js 16 App Router(static export) · React 19 · Tailwind v4 · next-intl(8 语言，URL [locale] 段) · Serwist PWA · Zustand v5 | [`learn-sciences/AGENTS.md`](./learn-sciences/AGENTS.md) |
| **learn-together** | `learn-together/` | 协作自习室 · 学一起（房间 / 实时 presence / 时段打卡）· auth 消费者 | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Prisma 7 · better-auth（消费者）· Zustand v5 · Zod v4 | [`learn-together/AGENTS.md`](./learn-together/AGENTS.md) |

> 8 语言 = en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE。

## 技术栈差异速查（跨项目工作必看）

跨项目共享代码前，必须先核对下表。**差异是真实阻断点，不是风格问题。**

| 维度 | learn-everything | learn-languages | learn-music | learn-sciences | learn-together |
|---|---|---|---|---|---|
| 框架 | Next.js 16 App Router | Next.js 16 App Router（RSC / server actions） | Next.js 16 App Router | Next.js 16 App Router（**static export**） | Next.js 16 App Router（RSC / server actions） |
| React | 19 | 19 | 19 | 19 | 19 |
| 路由 | Next App Router | Next App Router | Next App Router | Next App Router（`[locale]` 段） | Next App Router |
| Tailwind | **v4**（`@import "tailwindcss"`） | **v4**（CSS-first `@theme`/`@source`） | **v4**（`@import "tailwindcss"`） | **v4**（`@tailwindcss/postcss`） | **v4**（`@import "tailwindcss"`） |
| i18n | next-intl（8 语言，cookie） | next-intl（8 语言，cookie） | next-intl（8 语言，cookie） | next-intl（8 语言，URL `[locale]` 段） | next-intl（8 语言，cookie） |
| 状态 | 无 | Zustand + server state | Zustand v5 | Zustand v5 | Zustand v5 |
| 美学 | shadcn 风（card / shadow / Radix） | shadcn 风（card / shadow / Radix） | shadcn 风（card / shadow / Radix） | shadcn 风（card / shadow / Radix） | shadcn 风（card / shadow / Radix） |
| PWA | 无 | 无 | 无 | Serwist（injectManifest） | 无 |
| Auth | **better-auth（SSO 宿主）** | better-auth（**消费者**） | 无 | 无 | better-auth（**消费者**） |
| DB | **PostgreSQL + Prisma 7（auth schema 宿主）** | PostgreSQL + Prisma 7（learn-languages schema） | 无 | 无 | PostgreSQL + Prisma 7（learn-together schema） |
| 部署 | Vercel（根域名） | Vercel | Vercel | Vercel（`out/` 静态导出，PWA） | Vercel（`together.lernu.cc`） |

**含义：**
- **五项目技术栈已对齐**：Next.js 16 App Router + React 19 + Tailwind v4。learn-everything 是门户 + 中心认证宿主（auth schema 唯一宿主），learn-languages / learn-music / learn-sciences / learn-together 四个学习项目按各自定位组合能力。learn-music 与 learn-sciences 的架构迁移（unify-architecture plan）已完成。
- **学习项目 i18n 已统一**：均用 next-intl 支持 8 语言（en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE）。learn-everything / learn-languages / learn-music / learn-together 用 cookie-based locale（无 URL 段，`proxy.ts` 检测）；learn-sciences 因静态导出约束用 URL `[locale]` 段路由（`generateStaticParams` 预渲染所有 locale）。
- **学习项目 UI 美学已统一**：均通过 `@goddonebianu/design-system` 包消费 shadcn 风（card / shadow / Radix）原语。learn-music 旧的「禁 card / 3-color rule」（Vite 时代遗留）已在接入包时同步修订。
- **learn-sciences** 是静态导出（部署 Vercel），不支持 Server Actions / middleware / ISR；动态路由必须 `generateStaticParams`（含 `[locale]` 段的交叉积）。
- **认证架构（中心宿主 + 消费者）**：learn-everything 是 SSO 宿主，唯一拥有 auth schema DDL（注册/登录/邮件验证/忘记密码全在 `lernu.cc`）；learn-languages 与 learn-together 是消费者，镜像 auth schema 只读、不推 auth DDL。详见「共享资源 · 跨子域 SSO」。
- 任何带 `next/*`、`next-intl`、`better-auth`、`Prisma` 的代码**只能在项目内**，不可进共享层。

## 跨项目工程原则

通用底线，提炼自四个项目共有的工程价值观：

- **体系化思考**：改之前先理解全局，定位改动落在哪一层。修根因不修症状，涉及多模块时先理清数据与调用路径再动手。
- **高内聚低耦合**：一个模块只承担一个职责，依赖抽象而非实现，跨层只通过明确接口通信。
- **模块化思维**：按职责切分文件，每个文件小而独立、可单独测试。复杂流程拆成可组合的阶段（纯函数优先：可测、确定性、无副作用），编排层只负责串联。
- **优雅**：用问题最简单正确的表达。命名自解释，注释只留代码无法表达的「为什么」与非显然约束。
- **可复用**：同一逻辑出现 3 次以上，抽成共享工具一次写好。禁止复制粘贴。
- **健壮**：错误显式处理，不留空 catch、不吞异常。
- **拒绝屎山**：不为省事写「先这样吧」的临时方案。宁可多花时间把抽象做对，也不靠删注释、压缩逻辑、合并行、`as any` 把问题塞进现有结构。

## 通用硬约束（所有项目都遵守）

- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**——绕类型系统即拒审。learn-languages 与 learn-music 由 lint 强制，learn-sciences 由 TypeScript strict 兜底。
- **禁内联 SVG 图标**——统一用 [lucide-react](https://lucide.dev/)。四项目均依赖 lucide-react。
- **改动后必须本地验证通过再 commit/push**——各项目命令不同，见各自 AGENTS.md（learn-languages 有完整 lint 链；learn-music 与 learn-sciences 均有 Husky pre-commit + `pnpm build`；learn-sciences 由 CI 强制 push 前 build）。
- **删除/重命名文件时，必须同步更新引用该文件的测试和导入**——跨项目改动尤甚。
- **原生 `confirm()` / `prompt()` / `alert()` 禁用**——用项目内的组件化方案替代。

## 通用反模式（禁止）

- **`as any` / `@ts-ignore` / `@ts-expect-error`**：见上。
- **手动 `useMemo` / `useCallback` / `memo()`**：四项目均已开启 [React Compiler](https://react.dev/learn/react-compiler)（`reactCompiler: true` in `next.config.ts`），编译器自动处理 memoization，手写会被 lint 拒。
- **渲染阶段调用 `setState` / 读写 `localStorage` / `window` / `document`**：浏览器 API 只能在 `useEffect` 或事件处理函数中使用。SSR 安全的初始值用 `useState(default) + useEffect(update)` 模式。
- **`.then()` 无 `.catch()`**：用 `async/await` + try/catch，或链式 `.catch()`。
- **复制粘贴跨切面逻辑**：3 处以上同样的事必须抽共享工具。
- **内联错误结果 / 魔法字符串**：用常量或守卫函数。

> 项目特定反模式（如 learn-languages 的「server action 直调 LLM」「内联 SVG」「API routes 做数据操作」，learn-sciences 的「`src/` 内联内容数据」「动态路由缺 `generateStaticParams`」）见各自 AGENTS.md。

## 共享资源

### `@goddonebianu/design-system`（四项目均已接入，git URL 跟踪 main）

**状态：** 包骨架 + 源码迁入 + 解耦已完成（独立 git repo `design-system/`）。**四项目（learn-everything / learn-languages / learn-music / learn-sciences）均全量接入**，依赖声明统一为 `"@goddonebianu/design-system": "git+https://github.com/GoddoNebianU/design-system.git#main"`——**跟踪 `main` 分支 HEAD，不走 GitHub Packages npm registry**（零认证、零 `.npmrc`、独立开发者场景最简路径）。

**升级 design-system 的方式**：包 repo 推到 `main` 后，每个消费端跑 `pnpm update @goddonebianu/design-system` 重新解析 ref + 更新 lockfile。git URL 依赖**不支持 semver 范围**（`^0.1.0` 之类），每次升级是显式动作——这是该方案的已知取舍。

**Vercel 部署关键约束（重要）：** pnpm 解析 `#main`（branch ref）时会在 lockfile 里把 design-system 的 `resolution.repo` 写成 SSH 形式（`git@github.com:...`）。这是 [pnpm 已知 bug #13276](https://github.com/pnpm/pnpm/issues/13276)，修复 PR [#13290](https://github.com/pnpm/pnpm/pull/13290) 截至最新 pnpm 10.x/11.x 仍 OPEN。Vercel 的 deploy key 不覆盖 design-system repo，frozen-lockfile install 时 `git clone` SSH URL 会 `git_access_denied`。

**修复方式（四项目统一采用）**：每个消费项目的 `package.json` 加 `preinstall` script 注入 `git config --local insteadOf`，把 design-system 的 SSH URL 透明重写成 HTTPS（public repo 不需认证）：

```json
"scripts": {
  "preinstall": "git config --local url.\"https://github.com/GoddoNebianU/design-system\".insteadOf \"git@github.com:GoddoNebianU/design-system\" 2>/dev/null || true"
}
```

注意：用**精确匹配 design-system repo** 的 insteadOf（不是 `git@github.com:` 全局重写），避免影响项目自己的 SSH origin remote（learn-music 的 origin 是 SSH，全局重写会破坏 push）。

**定位：** 从 learn-languages 的 `src/design-system/`（32 个 CVA + Radix 原语）+ `cn` + theme 层抽取的**纯展示层** UI 包。零业务耦合（无 next-intl / Prisma / auth / 业务类型）。供所有 React ≥18 + Tailwind v4 项目消费。

**分发：** 独立 git repo，通过 git URL 依赖消费。各项目 install 时从 `codeload.github.com` 拉 tarball，**无需 `.npmrc`、无需 PAT**。

**产物形态：** ship TypeScript source（`.tsx`），不预构建 ESM/CJS。理由：Tailwind v4 需要 class 在源码可见以便 `@source` 扫描；Next.js 能直接编译 node_modules 内的 TSX。

**入口策略：** subpath exports（`@goddonebianu/design-system/button`、`/cn`、`/theme-provider`、`/tokens.css` 等），保持各项目现有的显式导入风格——**禁止在消费端用 barrel `@goddonebianu/design-system` 聚合导入**（沿用 learn-languages 的「禁内部 barrel」精神）。

**消费约束（每个消费项目必须配置）：**
1. `package.json`：加 `"@goddonebianu/design-system": "git+https://github.com/GoddoNebianU/design-system.git#main"`
2. Tailwind v4 CSS：`@source "@goddonebianu/design-system";`（让 Tailwind 扫描包内 class）+ `@import "@goddonebianu/design-system/tokens.css";`（注入设计 token）
3. Next.js 消费端：`next.config` 加 `transpilePackages: ["@goddonebianu/design-system"]`
4. **无需 `.npmrc`**（不走 npm registry，无认证摩擦）

**Scope 边界（包内 vs 项目内）：**
- **进包：** 32 个 design-system 原语、`cn`、`_shared`、`theme-provider`、`theme-presets`、`themes.json`、`tokens.css`
- **不进包：** `components/{ui,layout,follow}/` 业务组件（与 auth/server action/i18n/业务域强绑定）、各项目的 `lib/`/`hooks/`/`modules/`、`.font-ug`/课程/打印等专属 token

**接入现状：**
- learn-everything：**已接入**（git URL 跟踪 `main`，preinstall 强制 HTTPS）
- learn-languages：**已接入**（git URL 跟踪 `main`，preinstall 强制 HTTPS）
- learn-music：**已接入**（同上；origin 是 SSH remote，preinstall 用精确匹配 design-system 避免重写 origin）
- learn-sciences：**已接入**（同上；静态导出 + Serwist PWA，origin 是 HTTPS remote）
- learn-together：**已接入**（git URL 跟踪 `main`，preinstall 强制 HTTPS）

## 跨子域 SSO（中心宿主 + 消费者）

lernu.cc 采用 **better-auth 跨子域 cookie SSO**：单一账户体系，跨 `lernu.cc` / `lang.lernu.cc` / `together.lernu.cc` 自动登录。

**宿主与消费者：**
- **learn-everything 是 SSO 宿主**（`lernu.cc`）。唯一拥有 auth schema DDL：注册、登录、邮件验证、忘记密码/重置密码、登出页面（`app/(auth)/*`）+ `/api/auth/[...all]` 路由全在此。`prisma/schema.prisma` 的 `datasource.schemas = ["auth"]`，仅管 auth schema。AuthEvent 审计表由宿主拥有（消费者必须镜像，否则 `db push` 会静默 drop）。
- **learn-languages 与 learn-together 是消费者**。各自 `prisma/schema.prisma` 把 auth schema 4 个身份模型（User/Session/Account/Verification）+ AuthEvent 只读镜像，**绝不推 auth DDL**。各自 better-auth 实例是薄消费者（只 `auth.api.getSession` 读 session），无 signup/emailVerification/hooks/databaseHooks。

**共享基础设施：**
- **账户数据库共用 learn-languages 的 Postgres**（dev + prod 同一实例）。三 schema 并存：`auth`（better-auth 身份 + AuthEvent）、`learn-languages`（业务）、`learn-together`（业务）。跨 schema FK 引用 `auth.user.id` 工作，onDelete 按 schema 声明生效。
- **`BETTER_AUTH_SECRET` 三端同值**（per-environment：dev `.env` 一组、prod `.env.production` 一组）。HMAC 签名校验靠它，不一致则 token 跨 app 解析失败。
- **cookie 契约**：宿主 `advanced.crossSubDomainCookies: { enabled: true, domain: "lernu.cc" }` + `trustedOrigins` 含三子域。session cookie 名两端必须一致：`useSecureCookies` 显式钉死为 `NODE_ENV === "production"`（不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，否则 dev 一端 http 一端 https 会导致 cookie 名 `__Secure-` 前缀不对称）。
- **登录入口唯一**：消费者无登录页，所有「请登录」跳 `lernu.cc/login?redirect=<绝对 URL>`（必须是 `*.lernu.cc` 绝对地址，宿主 `getSafeSubdomainRedirectPath` 只放行 `lernu.cc`/`lang.lernu.cc`/`together.lernu.cc` 三 origin）。消费者用 `src/lib/auth-redirect.ts` 的 `loginRedirectUrl(pathname)` 统一构造，禁止散落手写。
- **登出两步**：子域无法清父域（`.lernu.cc`）cookie（RFC 6265）。消费者 `signOutAction` 先作废 DB session（`auth.api.signOut`），再 `redirect(hostLogoutUrl())` 跳宿主 `/logout` 清 cookie。
- **SMTP 经 env，非 DB**：邮件凭证（host/port/secure/user/pass/from）是 learn-everything 的静态环境变量（`SMTP_*`，`src/lib/env.ts` zod 校验），不存 SystemConfig 表。改 SMTP 需 redeploy。消费者无 SMTP 配置、无邮件发送能力。
- **CI auth 漂移守卫**：两个消费者都有 `scripts/lint/check-auth-schema-drift.ts`（直查 `information_schema` + `pg_tables` 比 identity 列 + auth 表存在性）+ `.husky/pre-push` 钩子 + `pnpm db:push-safe`（守卫在前，drift 则 `db push` 不执行）。消费者任何 `git push` 前、`db push` 前都会拦截漂移的 auth 镜像。

**关键决策（已在 learn-together plan 落地）：**
- **方案 B 细化**：`displayUsername` 留 `auth.User`（`username()` 插件身份字段，插件 `databaseHooks.user.create.before` 强制写入，无 options 关闭），与 `username` 成对。只有 `bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 是 learn-languages 业务字段，迁到 `learn-languages.UserProfile`。
- **auto-0 双保险**（learn-together 打卡）：时段结束未填的评分，在线用户由下次 sync 内嵌 auto-0 补，离线用户由 Vercel Cron（`/api/cron/sweep`，`CRON_SECRET` 守卫）扫描补。客户端倒计时只是 UI 引导。
- **实时 sync 用 AJAX 轮询**（learn-together），不上 WebSocket / Redis（Scope OUT）。3s 心跳，60s 超时离线。

## 跨项目工作原则

1. **动某项目前先读该项目的 AGENTS.md。** 地方法优先于宪法。
2. **跨项目改动（共享包、API 契约、数据格式）同时核对五个项目的兼容性。** 用上表「技术栈差异速查」做第一道筛选。
3. **共享层严格零业务耦合。** 任何 `next/*` / `next-intl` / `better-auth` / `Prisma` / 项目业务类型 → 不可进共享包，留在项目内。
4. **各项目任务流程按各自 AGENTS.md。** learn-languages 与 learn-everything 有完整 `lint → lint:auth → ... → build → commit` 链；learn-everything / learn-music / learn-sciences / learn-together 均有 Husky pre-commit（lint-staged）+ `pnpm build`；learn-sciences 额外由 CI 强制 push 前 build；learn-languages 与 learn-together（auth 消费者）额外有 `lint:auth-schema-drift` + `.husky/pre-push` 钩子防 auth 镜像漂移。
5. **共享包的改动要考虑对五个消费端的影响。** 五项目均已接入 `@goddonebianu/design-system`，包的 API 稳定性是它们正常工作的前提。
6. **五个项目独立发版、独立部署。** 均部署 Vercel（learn-everything / learn-languages / learn-music / learn-together 是 Next.js server 模式，learn-sciences 是 static export + Serwist PWA，`out/` 静态导出后由 Vercel 托管）。

## 技术栈对齐状态

五项目技术栈已对齐：**Next.js 16 App Router + React 19 + Tailwind v4**，均启用 React Compiler，均消费 `@goddonebianu/design-system`，均支持 next-intl 8 语言（en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE）。learn-everything 是门户 + 中心认证宿主（Prisma / better-auth / nodemailer，无 Zustand）；learn-languages / learn-music / learn-sciences / learn-together 均用 Zustand v5，其中 learn-languages 与 learn-together 是 auth 消费者。剩余非阻断差异：i18n 路由策略（cookie-based vs URL `[locale]` 段）因部署模式不同而异——共享组件接收已翻译字符串作 props，内部不调翻译 hook，故策略差异不阻断跨项目工作。
