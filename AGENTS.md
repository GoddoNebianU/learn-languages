# 学一切 · LERNU.CC

lernu.cc（品牌名「学一切」/「Learn Everything」）是一个**单 git monorepo**，承载 5 个 Next.js 应用 + 2 个共享包，统一部署在 Docker compose + Cloudflare Tunnel 上。本文件是 **monorepo 层的工作契约与索引**：跨项目的通用原则、技术栈差异速查、共享资源说明、部署拓扑。各项目的特定约束（业务规则、数据库、认证、i18n、美学等）在各自 `AGENTS.md` 里——**动手某项目前先读该项目的 AGENTS.md**。

> 根目录 AGENTS.md 是「宪法」，各项目 AGENTS.md 是「地方法」。冲突时，在该项目内部以地方法优先。

## 仓库拓扑

- 根目录（`/`）**是**一个 git repo（pnpm workspace），统一历史、统一 issue/PR。
- 5 个应用位于 `apps/<app>/`，2 个共享包位于 `packages/{design-system,shared-business}/`。
- 部署形态：**Docker compose（`docker-compose.yml`）+ Cloudflare Tunnel**（单 tunnel、5 ingress 规则）。详见「部署拓扑」。
- `.omo/` 是规划工作目录（prometheus planner 产物），不属于代码，执行后可清。

```
lernu.cc/
├── AGENTS.md              # 本文件（monorepo 宪法 + 索引）
├── README.md              # quickstart（指向本文件 + DEPLOY.md）
├── DEPLOY.md              # 部署 runbook（CF Tunnel + secrets + compose + smoke test）
├── docker-compose.yml     # 5 apps + cron sidecar（+ 可选 cloudflared 容器），共享 edge bridge 网络
├── .env.example           # 所有 app 的 env 键文档（per-app .env 由 operator 拆分）
├── pnpm-workspace.yaml    # workspace 定义（apps/* + packages/*）
├── package.json           # 根 scripts（dev:<app> / build / lint / typecheck）
├── apps/
│   ├── learn-everything/  # 根域名门户（学一切）+ 中心认证宿主
│   ├── learn-languages/   # 主项目（学语言）· auth 消费者
│   ├── learn-music/       # 学音乐
│   ├── learn-sciences/    # 学科学（PWA）
│   └── learn-together/    # 学一起 / 自习室 · auth 消费者
├── packages/
│   ├── design-system/     # @goddonebianu/design-system · 纯展示层原语（零业务耦合）
│   └── shared-business/   # @lernu/shared-business · 业务耦合允许的共享组件（i18n/auth-aware）
├── cloudflared/           # CF Tunnel 配置（可选 locally-managed 容器模式，生产用 systemd remotely-managed）
├── cron/                  # crond sidecar（每分钟 hit learn-together sweep 端点）
└── .omo/                  # 规划工作目录（drafts/plans/evidence）
```

## 项目索引

| 项目                 | 路径                     | 定位                                                                 | 技术栈要点                                                                                                                 | 详细约定                                                               |
| -------------------- | ------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **learn-everything** | `apps/learn-everything/` | 根域名门户（学一切）· 入口索引站 · **中心认证宿主**                  | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Prisma 7 · better-auth · nodemailer                   | [`apps/learn-everything/AGENTS.md`](./apps/learn-everything/AGENTS.md) |
| **learn-languages**  | `apps/learn-languages/`  | 全栈语言学习平台 · 学语言（AI 翻译/词典/TTS/课程/牌组）· auth 消费者 | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · better-auth（消费者）· Prisma 7 · Zod v4              | [`apps/learn-languages/AGENTS.md`](./apps/learn-languages/AGENTS.md)   |
| **learn-music**      | `apps/learn-music/`      | 音乐学习工具 · 学音乐（耳训 + 音高检测 + 竖笛指法）                  | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Zustand v5                                            | [`apps/learn-music/AGENTS.md`](./apps/learn-music/AGENTS.md)           |
| **learn-sciences**   | `apps/learn-sciences/`   | 科学学科学习工具 · 学科学（考纲 + 公式 + 例题，PWA 离线）            | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言，URL [locale] 段) · Serwist PWA · Zustand v5             | [`apps/learn-sciences/AGENTS.md`](./apps/learn-sciences/AGENTS.md)     |
| **learn-together**   | `apps/learn-together/`   | 协作自习室 · 学一起（房间 / 实时 presence / 时段打卡）· auth 消费者  | Next.js 16 App Router · React 19 · Tailwind v4 · next-intl(8 语言) · Prisma 7 · better-auth（消费者）· Zustand v5 · Zod v4 | [`apps/learn-together/AGENTS.md`](./apps/learn-together/AGENTS.md)     |

> 8 语言 = en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE。

## 技术栈差异速查（跨项目工作必看）

跨项目共享代码前，必须先核对下表。**差异是真实阻断点，不是风格问题。**

| 维度     | learn-everything                              | learn-languages                                 | learn-music                        | learn-sciences                         | learn-together                                 |
| -------- | --------------------------------------------- | ----------------------------------------------- | ---------------------------------- | -------------------------------------- | ---------------------------------------------- |
| 框架     | Next.js 16 App Router                         | Next.js 16 App Router（RSC / server actions）   | Next.js 16 App Router              | Next.js 16 App Router                  | Next.js 16 App Router（RSC / server actions）  |
| React    | 19                                            | 19                                              | 19                                 | 19                                     | 19                                             |
| 路由     | Next App Router                               | Next App Router                                 | Next App Router                    | Next App Router（`[locale]` 段）       | Next App Router                                |
| Tailwind | **v4**（`@import "tailwindcss"`）             | **v4**（CSS-first `@theme`/`@source`）          | **v4**（`@import "tailwindcss"`）  | **v4**（`@tailwindcss/postcss`）       | **v4**（`@import "tailwindcss"`）              |
| i18n     | next-intl（8 语言，cookie）                   | next-intl（8 语言，cookie）                     | next-intl（8 语言，cookie）        | next-intl（8 语言，URL `[locale]` 段） | next-intl（8 语言，cookie）                    |
| 状态     | 无                                            | Zustand + server state                          | Zustand v5                         | Zustand v5                             | Zustand v5                                     |
| 美学     | shadcn 风（card / shadow / Radix）            | shadcn 风（card / shadow / Radix）              | shadcn 风（card / shadow / Radix） | shadcn 风（card / shadow / Radix）     | shadcn 风（card / shadow / Radix）             |
| PWA      | 无                                            | 无                                              | 无                                 | Serwist（injectManifest）              | 无                                             |
| Auth     | **better-auth（SSO 宿主）**                   | better-auth（**消费者**）                       | 无                                 | 无                                     | better-auth（**消费者**）                      |
| DB       | **PostgreSQL + Prisma 7（auth schema 宿主）** | PostgreSQL + Prisma 7（learn-languages schema） | 无                                 | 无                                     | PostgreSQL + Prisma 7（learn-together schema） |
| 部署     | Docker compose（`lernu.cc`）                  | Docker compose（`lang.lernu.cc`）               | Docker compose（`music.lernu.cc`） | Docker compose（`sci.lernu.cc`）       | Docker compose（`room.lernu.cc`）              |

**含义：**

- **五项目技术栈已对齐**：Next.js 16 App Router + React 19 + Tailwind v4。learn-everything 是门户 + 中心认证宿主（auth schema 唯一宿主），learn-languages / learn-music / learn-sciences / learn-together 四个学习项目按各自定位组合能力。learn-music 与 learn-sciences 的架构迁移（unify-architecture plan）已完成。
- **学习项目 i18n 已统一**：均用 next-intl 支持 8 语言（en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE）。learn-everything / learn-languages / learn-music / learn-together 用 cookie-based locale（无 URL 段，`proxy.ts` 检测）；learn-sciences 沿用 URL `[locale]` 段路由（历史选型，standalone server 模式下仍保留段路由 + `generateStaticParams` 预渲染）。
- **学习项目 UI 美学已统一**：均通过 `@goddonebianu/design-system` 包消费 shadcn 风（card / shadow / Radix）原语。learn-music 旧的「禁 card / 3-color rule」（Vite 时代遗留）已在接入包时同步修订。
- **learn-sciences** 是 standalone server（`output: "standalone"`），Docker 部署。支持 Server Actions / middleware / ISR；`[locale]` 段路由 + `generateStaticParams` 作为路由预渲染提示保留（非硬约束）。Serwist `swDest` 钉到 `public/sw.js`，由 `next build && serwist build` 产出。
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
- **schema 变更时 dev 和 prod 两库都必须先更新再部署**——改 `prisma/schema.prisma` 后，先 `pnpm db:push-safe` 推 dev DB（`.env`），再推 prod DB（`.env.production` / VPS 生产 Postgres），**然后**才能部署新代码。顺序反了会导致新代码读/写 DB 里尚不存在的列 → 运行时 500 或审计静默丢失。host 改 auth schema 时，消费者的 auth 镜像也必须同步更新（否则消费者 `db push` 静默 drop 未镜像的表）。VPS 生产 DB 可直接 `ssh root@vps.example.com` 后 `sudo -u postgres psql` 执行 DDL，或本地 `DATABASE_URL=<prod_url> pnpm --filter <app> db:push-safe`。
- **Docker 镜像编译只在本机做，绝不在 VPS 上编译**——VPS 只有 2 core / 2G RAM，跑 `docker compose build` 会 OOM 或卡死导致 SSH 不可达。部署流程固定为：本机 `docker compose build` → `docker push` 到 TCR → VPS `docker compose pull` + `restart`。`scripts/deploy.sh --full` 或 `--push-only` 已遵循此流程；**禁止 `deploy.sh --vps-only` 之外的 VPS 侧 build 操作**（`--vps-only` 本身也只 pull 不 build）。

## 通用反模式（禁止）

- **`as any` / `@ts-ignore` / `@ts-expect-error`**：见上。
- **手动 `useMemo` / `useCallback` / `memo()`**：四项目均已开启 [React Compiler](https://react.dev/learn/react-compiler)（`reactCompiler: true` in `next.config.ts`），编译器自动处理 memoization，手写会被 lint 拒。
- **渲染阶段调用 `setState` / 读写 `localStorage` / `window` / `document`**：浏览器 API 只能在 `useEffect` 或事件处理函数中使用。SSR 安全的初始值用 `useState(default) + useEffect(update)` 模式。
- **`.then()` 无 `.catch()`**：用 `async/await` + try/catch，或链式 `.catch()`。
- **复制粘贴跨切面逻辑**：3 处以上同样的事必须抽共享工具。
- **内联错误结果 / 魔法字符串**：用常量或守卫函数。

> 项目特定反模式（如 learn-languages 的「server action 直调 LLM」「内联 SVG」「API routes 做数据操作」，learn-sciences 的「`src/` 内联内容数据」「动态路由缺 `generateStaticParams`」）见各自 AGENTS.md。

## 共享资源

monorepo 有两个共享包，位于 `packages/`，均以 **pnpm workspace 包**消费（`workspace:*`），不走 npm registry、不走 git URL。所有 5 个 app 均通过 `"@goddonebianu/design-system": "workspace:*"` + `"@lernu/shared-business": "workspace:*"` 接入。改共享包源码后，消费端在下次 `pnpm build` / `pnpm dev` 即生效——**无显式升级动作**（不像 git URL 依赖）。

### `@goddonebianu/design-system`（纯展示层 · 零业务耦合）

**定位：** 从 learn-languages 的 `src/design-system/`（32 个 CVA + Radix 原语）+ `cn` + theme 层抽取的**纯展示层** UI 包。**零业务耦合**（无 next-intl / Prisma / auth / 业务类型）。供所有 React ≥18 + Tailwind v4 项目消费。

**Scope 边界（包内 vs 项目内）：**

- **进包：** 32 个 design-system 原语、`cn`、`_shared`、`theme-provider`、`theme-presets`、`themes.json`、`tokens.css`
- **不进包：** `components/{ui,layout,follow}/` 业务组件（与 auth/server action/i18n/业务域强绑定）、各项目的 `lib/`/`hooks/`/`modules/`、`.font-ug`/课程/打印等专属 token——这些是各 app 自己的，或放进 `@lernu/shared-business`

**产物形态：** ship TypeScript source（`.tsx`），不预构建 ESM/CJS。理由：Tailwind v4 需要 class 在源码可见以便 `@source` 扫描；Next.js 能直接编译 node_modules/workspace 内的 TSX。

**入口策略：** subpath exports（`@goddonebianu/design-system/button`、`/cn`、`/theme-provider`、`/tokens.css` 等），保持各项目现有的显式导入风格——**禁止在消费端用 barrel `@goddonebianu/design-system` 聚合导入**（沿用 learn-languages 的「禁内部 barrel」精神）。

**消费约束（每个消费项目已配置）：**

1. `package.json`：`"@goddonebianu/design-system": "workspace:*"`
2. Tailwind v4 CSS：`@source "../node_modules/@goddonebianu/design-system/src"`（让 Tailwind 扫描包内 class）+ `@import "@goddonebianu/design-system/tokens.css"`（注入设计 token）
3. Next.js 消费端：`transpilePackages: ["@goddonebianu/design-system"]`
4. **无需 `.npmrc`**——workspace 包由 pnpm 直接 link

### `@lernu/shared-business`（业务耦合允许 · i18n/auth-aware）

**定位：** 与 design-system 的「零业务耦合」相反，这个包**允许**业务耦合：可以 `import next-intl`、可以引用 auth shape、可以封装跨多个 app 高度同构的业务组件（如 LanguageSwitcher、AuthFormShell）。从 learn-everything / learn-languages 抽取，目的是消除跨 app 的复制粘贴。

**Scope（已抽取）：**

- `language-switcher` — 8 语言切换 dropdown（next-intl cookie 写入）
- `auth-form-shell` — 认证表单共用壳（login/signup/forgot-password 复用）
- `messages` — 跨 app 共用的 next-intl message 资源

**不在包内：** 仍各 app 自己的 `modules/`、`hooks/`、业务 service、domain 类型——这些差异度高，强行抽取反而增加耦合（Wave 4 EXIT CONDITION：只抽取跨消费者结构近同的组件）。

**入口策略：** 同 design-system，subpath exports（`@lernu/shared-business/language-switcher` 等），禁 barrel 聚合导入。

**依赖：** `@goddonebianu/design-system`（`workspace:*`）+ `lucide-react`；peerDepend `next` / `next-intl` / `react`。无 `next/*`、`better-auth`、`Prisma` 依赖——auth shape 经类型透传（接 props），不直接 import。

## 部署拓扑（VPS + Docker compose + Cloudflare Tunnel）

生产部署在**单台 VPS**（`root@vps.example.com`，2 core / 2G RAM / Ubuntu 24.04）上，由 **Docker compose + Cloudflare Tunnel** 组合提供服务。**无任何公网 host port 暴露**——外部访问唯一入口是 Cloudflare Tunnel。

### 子域名映射（canonical）

| 子域名           | compose service    | host port       | app             |
| ---------------- | ------------------ | --------------- | --------------- |
| `lernu.cc`       | `learn-everything` | 127.0.0.1:43220 | 门户 + SSO 宿主 |
| `lang.lernu.cc`  | `learn-languages`  | 127.0.0.1:43221 | 学语言          |
| `music.lernu.cc` | `learn-music`      | 127.0.0.1:43222 | 学音乐          |
| `sci.lernu.cc`   | `learn-sciences`   | 127.0.0.1:43223 | 学科学（PWA）   |
| `room.lernu.cc`  | `learn-together`   | 127.0.0.1:43224 | 学一起 / 自习室 |

> 子域名是 canonical 的——学习室项目子域名为 `room.lernu.cc`（旧名已废弃）。

### 服务拓扑

- **VPS**：`root@vps.example.com`（2 core / 2G RAM），仓库部署路径 `/opt/lernu.cc`。
- **`docker-compose.yml`**：6 个 build 服务（5 apps + cron sidecar），全部挂在 `edge` bridge network（172.18.0.0/16）。各 app 的 `build.context: .`，`dockerfile: apps/<app>/Dockerfile`（多阶段 standalone build）。镜像推送到 **TCR 个人版** `registry.example.com/lernu/*`，由 `scripts/deploy.sh` 一键部署（build → push → VPS pull → restart → smoke test）。无 postgres/redis service——**宿主机 Postgres**（详见下文）。
- **VPS `docker-compose.override.yml`**（gitignored，不在仓库）：把 5 个 app 容器的 :3000 映射到 `127.0.0.1:43220-43224`（仅 loopback，不对外暴露）。
- **cloudflared**（生产）：**systemd 服务**（非 Docker 容器），**remotely-managed 模式**（token 认证，ingress 规则在 Cloudflare Dashboard 配置——5 个子域名 → `http://localhost:43220-43224`）。仓库 `cloudflared/` 目录 + `docker-compose.yml` 里的 cloudflared service 是**可选的 locally-managed 容器模式**（备选方案，生产不用）。Tunnel 创建/DNS 路由是**手动一次性步骤**，见 DEPLOY.md。
- **Postgres**：VPS **宿主机** Postgres 16（`listen_addresses='*'`，`pg_hba.conf` 允许 Docker 网段 `172.18.0.0/16`），3 schema 共存：`auth`（better-auth 身份 + AuthEvent）、`learn-languages`（业务）、`learn-together`（业务）。Docker 容器经 Docker gateway `172.18.0.1:5432` 连宿主 Postgres，各 app 经 `env_file: [apps/<app>/.env]` 的 `DATABASE_URL` 连。
- **cron**：alpine:3.20 + crond sidecar，每分钟 hit `http://learn-together:3000/api/cron/sweep`（learn-together 的 auto-0 兜底 + 无人房间解散）。`CRON_SECRET` 经 `envsubst`（来自 `gettext` 包）注入 crontab；entrypoint 校验 `CRON_SECRET` 必须纯字母数字（防 shell 注入）。
- **Docker base images**：`docker.1ms.run/library/node:22-slim`（Docker Hub 国内镜像，Docker Hub 在国内不可达）。
- **npm registry**：`https://mirrors.cloud.tencent.com/npm/`（腾讯云 npm 镜像）。
- **smoke test**：`scripts/deploy.sh` 部署末尾自动 `curl http://localhost:{43220..43224}/`（宿主 loopback）。外部 smoke 走 tunnel：`curl -sk https://lernu.cc`。

部署/运维详细 runbook（CF Tunnel 一次性设置、secrets provisioning、smoke test、更新、rollback）见 [`DEPLOY.md`](./DEPLOY.md)。

## 配置系统（.env 统一）

所有 app 的配置统一走 `process.env`，无 JSON 配置文件。需要校验的 app 用 `src/lib/env.ts` 暴露类型化导出。

**各 app 配置形态：**

| app              | `src/lib/env.ts` | 校验方式                 | 备注                                 |
| ---------------- | ---------------- | ------------------------ | ------------------------------------ |
| learn-everything | 有               | `@t3-oss/env-nextjs`+Zod | SSO 宿主，SMTP/auth/portal 全 env 化 |
| learn-languages  | 有               | `@t3-oss/env-nextjs`+Zod | 原 `config.json` 已移除（见下）      |
| learn-together   | 有               | 直读 `process.env`       | 无 t3-env 包装，`env.ts` 聚合导出    |
| learn-music      | 无               | 无                       | config-free，仅少量 `NEXT_PUBLIC_*`  |
| learn-sciences   | 无               | 无                       | config-free，仅少量 `NEXT_PUBLIC_*`  |

**learn-languages `config.json` 已移除：** 原 `config.json`（运行时 JSON 配置）+ `src/lib/config.ts`（加载器）已完整删除。所有配置项（DB / auth / LLM / TTS / 4 个 feature flag / rate limit）改由 `src/lib/env.ts` 的 `serverEnv`（`@t3-oss/env-nextjs` + Zod v4）从 `process.env` 校验读取。capability 系统（`src/lib/capability/`）同步改读 `serverEnv.ENABLE_*` / `serverEnv.LLM_*`。

**跨 app 不变量：** 部分 secret 必须跨 app 一致，否则静默故障：

- `BETTER_AUTH_SECRET`：learn-everything + learn-languages + learn-together 三端同值（SSO HMAC 签名，不一致则 token 跨 app 解析失败）
- `CRON_SECRET`：cron sidecar + learn-together 同值（cron 鉴权，不一致则 sweep 静默 401）

`scripts/check-cross-app-invariants.ts` 读各 app 的 `.env` 比对这两个 key。`scripts/deploy.sh` 在 VPS 侧部署前以 `--strict` 模式强制执行（要求真实 `.env`，不允许 `.env.example` 兜底），drift 则部署中止。本地手动校验：`npx tsx scripts/check-cross-app-invariants.ts`。

**Docker `NEXT_PUBLIC_*` build-args：** Next.js 的 `NEXT_PUBLIC_*` 在 build 时烘焙进 client bundle，运行时 `env_file` 无法覆盖。各 auth app 的 `Dockerfile` 用 `ARG NEXT_PUBLIC_*`（带 dev 默认值）接收，`docker-compose.yml` 的 `build.args` 从 operator shell 的 `<APP_PREFIX>_NEXT_PUBLIC_*` 映射传入。learn-languages 示例：

```yaml
# docker-compose.yml（节选）
learn-languages:
  build:
    dockerfile: apps/learn-languages/Dockerfile
    args:
      NEXT_PUBLIC_BASE_URL: ${LEARN_LANGUAGES_NEXT_PUBLIC_BASE_URL:-https://lang.lernu.cc}
      NEXT_PUBLIC_LERNU_ORIGIN: ${LEARN_LANGUAGES_NEXT_PUBLIC_LERNU_ORIGIN:-https://lernu.cc}
```

operator 不 export 这些变量时回落到 compose 内的 production 默认值，生产部署零配置。非默认构建（staging 等）需在 `docker compose build` 前 export 对应变量。Server-side env（`DATABASE_URL` / `BETTER_AUTH_SECRET` / `LLM_API_KEY` 等）不走 build-arg，运行时由 `env_file: [apps/<app>/.env]` 注入，详见 DEPLOY.md §2。

## 本地开发（dev.lernu.cc pseudo-subdomains + 跨子域 SSO）

本地 dev 通过 `dev.lernu.cc` 这一组 **真实 lernu.cc 域名的伪子域名**（`dev.lernu.cc` / `lang.dev.lernu.cc` / `music.dev.lernu.cc` / `sci.dev.lernu.cc` / `room.dev.lernu.cc`）跑 5 个 Next.js dev server，**完全复用生产 SSO 架构**（cookie domain `lernu.cc`、跨子域 cookie 自动登录、宿主+消费者三端对称）。

### 一次性 /etc/hosts 设置

`dev.lernu.cc` 等域名是真实公网 DNS 指向 Cloudflare 的子域名——为了让本地浏览器解析到 `127.0.0.1`，需要在 `/etc/hosts` 加一行（脚本幂等，已存在则跳过）：

```bash
sudo sh scripts/dev/setup-hosts.sh
```

写入条目：`127.0.0.1 dev.lernu.cc lang.dev.lernu.cc music.dev.lernu.cc sci.dev.lernu.cc room.dev.lernu.cc`。

> 因为这些都是 `lernu.cc` 的（子）域名，浏览器把 cookie 写到 parent domain `lernu.cc` 时，**dev 子域与生产子域共享 parent domain**——`crossSubDomainCookies.domain: "lernu.cc"` 在 dev/prod 都生效，无需为 dev 单独配。

### 端口分配（root `package.json` dev scripts）

每个 app 固定一个 dev 端口，与 `scripts/dev/setup-hosts.sh` 一一对应：

| 脚本                        | dev URL                         | 端口  | app             |
| --------------------------- | ------------------------------- | ----- | --------------- |
| `pnpm dev:learn-everything` | http://dev.lernu.cc:43220       | 43220 | 门户 + SSO 宿主 |
| `pnpm dev:learn-languages`  | http://lang.dev.lernu.cc:43221  | 43221 | 学语言          |
| `pnpm dev:learn-music`      | http://music.dev.lernu.cc:43222 | 43222 | 学音乐          |
| `pnpm dev:learn-sciences`   | http://sci.dev.lernu.cc:43223   | 43223 | 学科学          |
| `pnpm dev:learn-together`   | http://room.dev.lernu.cc:43224  | 43224 | 学一起          |

dev scripts 用 `next dev -p <port> -H 0.0.0.0`，`-H 0.0.0.0` 让 dev server 接受来自 `dev.lernu.cc` 等 hostname（不只是 `localhost`）的连接。

### SSO 流程（dev 验证）

1. 跑 `pnpm dev:learn-everything`（宿主，:43220）+ 至少一个消费者（如 `pnpm dev:learn-together` :43224）。
2. 浏览器访问 `http://room.dev.lernu.cc:43224/`——未登录会被跳到 `http://dev.lernu.cc:43220/login?redirect=http://room.dev.lernu.cc:43224/`。
3. 在 :43220 登录（注意 dev cookie **无 `__Secure-` 前缀、无 `Secure` 属性**，因为 `useSecureCookies = NODE_ENV === "production"` 在 dev 为 false——HTTP 可读写）。
4. 登录成功后宿主 `getSafeSubdomainRedirectPath` 放行 `http://room.dev.lernu.cc:43224/`（dev 模式信任 origin，含 `http:`），浏览器跳回 :43224——**已登录**（`.lernu.cc` parent domain cookie 自动带上）。

### dev 模式的 trustedOrigins + safe-redirect 放行

`apps/learn-everything/src/lib/auth/index.ts` 与 `src/lib/safe-subdomain-redirect.ts` 都用 `process.env.NODE_ENV === "development"` 守卫加 dev origin：

```ts
trustedOrigins: [
  "https://lernu.cc", "https://lang.lernu.cc", "https://room.lernu.cc",
  ...(process.env.NODE_ENV === "development"
    ? ["http://dev.lernu.cc:43220", "http://lang.dev.lernu.cc:43221", "http://room.dev.lernu.cc:43224"]
    : []),
],
```

`safe-subdomain-redirect.ts` 同样在 dev 模式放行 `http:` protocol（否则 protocol guard 会拦 http）。生产 build (`NODE_ENV=production`) 不含 dev origin，零安全影响。

### per-app dev .env（gitignored）

每个 auth app 的 dev `.env`（`apps/<app>/.env`，gitignored）需把 `BETTER_AUTH_URL` + `NEXT_PUBLIC_BASE_URL` 钉到 dev URL，并把 `BETTER_AUTH_SECRET` 在三端设为**同一值**（HMAC 签名要求）：

| app              | BETTER_AUTH_URL                  | NEXT_PUBLIC_BASE_URL             | NEXT_PUBLIC_LERNU_ORIGIN    |
| ---------------- | -------------------------------- | -------------------------------- | --------------------------- |
| learn-everything | `http://dev.lernu.cc:43220`      | (无，宿主默认从 BETTER_AUTH_URL) | —                           |
| learn-languages  | `http://lang.dev.lernu.cc:43221` | `http://lang.dev.lernu.cc:43221` | `http://dev.lernu.cc:43220` |
| learn-together   | `http://room.dev.lernu.cc:43224` | `http://room.dev.lernu.cc:43224` | `http://dev.lernu.cc:43220` |

> learn-languages 自带的 `--experimental-https`（在 app 内部 `dev` script）会被 root `pnpm dev:learn-languages` 绕过（root script 直接 `next dev`，不走 app 内部 script）——dev SSO 用 HTTP，不要 HTTPS。

## 跨子域 SSO（中心宿主 + 消费者）

lernu.cc 采用 **better-auth 跨子域 cookie SSO**：单一账户体系，跨 `lernu.cc` / `lang.lernu.cc` / `room.lernu.cc` 自动登录。

**宿主与消费者：**

- **learn-everything 是 SSO 宿主**（`lernu.cc`）。唯一拥有 auth schema DDL：注册、登录、邮件验证、忘记密码/重置密码、登出页面（`app/(auth)/*`）+ `/api/auth/[...all]` 路由全在此。`prisma/schema.prisma` 的 `datasource.schemas = ["auth"]`，仅管 auth schema。AuthEvent 审计表由宿主拥有（消费者必须镜像，否则 `db push` 会静默 drop）。
- **learn-languages 与 learn-together 是消费者**。各自 `prisma/schema.prisma` 把 auth schema 4 个身份模型（User/Session/Account/Verification）+ AuthEvent 只读镜像，**绝不推 auth DDL**。各自 better-auth 实例是薄消费者（只 `auth.api.getSession` 读 session），无 signup/emailVerification/hooks/databaseHooks。

**共享基础设施：**

- **账户数据库共用 learn-languages 的 Postgres**（dev + prod 同一实例）。三 schema 并存：`auth`（better-auth 身份 + AuthEvent）、`learn-languages`（业务）、`learn-together`（业务）。跨 schema FK 引用 `auth.user.id` 工作，onDelete 按 schema 声明生效。
- **`BETTER_AUTH_SECRET` 三端同值**（per-environment：dev `.env` 一组、prod `.env.production` 一组）。HMAC 签名校验靠它，不一致则 token 跨 app 解析失败。
- **cookie 契约**：宿主 `advanced.crossSubDomainCookies: { enabled: true, domain: "lernu.cc" }` + `trustedOrigins` 含三子域。session cookie 名两端必须一致：`useSecureCookies` 显式钉死为 `NODE_ENV === "production"`（不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，否则 dev 一端 http 一端 https 会导致 cookie 名 `__Secure-` 前缀不对称）。
- **登录入口唯一**：消费者无登录页，所有「请登录」跳 `lernu.cc/login?redirect=<绝对 URL>`（必须是 `*.lernu.cc` 绝对地址，宿主 `getSafeSubdomainRedirectPath` 只放行 `lernu.cc`/`lang.lernu.cc`/`room.lernu.cc` 三 origin）。消费者用 `src/lib/auth-redirect.ts` 的 `loginRedirectUrl(pathname)` 统一构造，禁止散落手写。
- **登出两步**：子域无法清父域（`.lernu.cc`）cookie（RFC 6265）。消费者 `signOutAction` 先作废 DB session（`auth.api.signOut`），再 `redirect(hostLogoutUrl())` 跳宿主 `/logout` 清 cookie。
- **SMTP 经 env，非 DB**：邮件凭证（host/port/secure/user/pass/from）是 learn-everything 的静态环境变量（`SMTP_*`，`src/lib/env.ts` zod 校验），不存 SystemConfig 表。改 SMTP 需 redeploy。消费者无 SMTP 配置、无邮件发送能力。
- **CI auth 漂移守卫**：两个消费者都有 `scripts/lint/check-auth-schema-drift.ts`（直查 `information_schema` + `pg_tables` 比 identity 列 + auth 表存在性）+ `.husky/pre-push` 钩子 + `pnpm db:push-safe`（守卫在前，drift 则 `db push` 不执行）。消费者任何 `git push` 前、`db push` 前都会拦截漂移的 auth 镜像。

**关键决策（已在 learn-together plan 落地）：**

- **方案 B 细化**：`displayUsername` 留 `auth.User`（`username()` 插件身份字段，插件 `databaseHooks.user.create.before` 强制写入，无 options 关闭），与 `username` 成对。只有 `bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 是 learn-languages 业务字段，迁到 `learn-languages.UserProfile`。
- **auto-0 双保险**（learn-together 打卡）：时段结束未填的评分，在线用户由下次 sync 内嵌 auto-0 补，离线用户由 cron sidecar（`/api/cron/sweep`，`CRON_SECRET` 守卫，每分钟触发）扫描补。客户端倒计时只是 UI 引导。
- **实时 sync 用 AJAX 轮询**（learn-together），不上 WebSocket / Redis（Scope OUT）。3s 心跳，60s 超时离线。

## 跨项目工作原则

1. **动某项目前先读该项目的 AGENTS.md。** 地方法优先于宪法。
2. **跨项目改动（共享包、API 契约、数据格式）同时核对五个项目的兼容性。** 用上表「技术栈差异速查」做第一道筛选。
3. **共享层严格零业务耦合。** 任何 `next/*` / `next-intl` / `better-auth` / `Prisma` / 项目业务类型 → 不可进 `@goddonebianu/design-system`；业务耦合允许进 `@lernu/shared-business`（但 auth shape 仍只经类型透传，不直接 import）。
4. **各项目任务流程按各自 AGENTS.md。** learn-languages 与 learn-everything 有完整 `lint → lint:auth → ... → build → commit` 链；learn-everything / learn-music / learn-sciences / learn-together 均有 Husky pre-commit（lint-staged）+ `pnpm build`；learn-sciences 额外由 CI 强制 push 前 build；learn-languages 与 learn-together（auth 消费者）额外有 `lint:auth-schema-drift` + `.husky/pre-push` 钩子防 auth 镜像漂移。从 monorepo root 一律用 `pnpm --filter <app> <cmd>` 驱动。
5. **共享包的改动要考虑对五个消费端的影响。** 五项目均已接入 `@goddonebianu/design-system` 与 `@lernu/shared-business`（`workspace:*`），包的 API 稳定性是它们正常工作的前提。
6. **五个项目统一在 monorepo 内、统一部署。** Docker compose（`docker-compose.yml`）跑 5 apps + cron sidecar；所有 app 都是 Next.js standalone server 模式，由 cloudflared systemd 服务统一暴露 5 个子域名。详见「部署拓扑」与 DEPLOY.md。

## 技术栈对齐状态

五项目技术栈已对齐：**Next.js 16 App Router + React 19 + Tailwind v4**，均启用 React Compiler，均消费 `@goddonebianu/design-system`，均支持 next-intl 8 语言（en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE）。learn-everything 是门户 + 中心认证宿主（Prisma / better-auth / nodemailer，无 Zustand）；learn-languages / learn-music / learn-sciences / learn-together 均用 Zustand v5，其中 learn-languages 与 learn-together 是 auth 消费者。剩余非阻断差异：i18n 路由策略（cookie-based vs URL `[locale]` 段）因部署模式不同而异——共享组件接收已翻译字符串作 props，内部不调翻译 hook，故策略差异不阻断跨项目工作。
