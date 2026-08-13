# @lernu/infra-tooling

lernu.cc monorepo 的**运行时基础设施**共享包：winston logger、预期错误体系、Prisma client 工厂、内存限流、locale 检测（proxy）。曾是 learn-everything / learn-languages / learn-together 各自复制的 `src/lib/{logger,errors,ip-limiter,db,env}` + 4 个 app 的 `proxy.ts`，此处收拢为单一真源。Ships TypeScript source（transpilePackages + tsx）。

## 导出（subpath，禁 barrel）

| 入口                              | 内容                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `@lernu/infra-tooling/logger`     | `logger`（winston 单例）+ `createLogger(context)`；dev console 彩色 / prod JSON + 可选文件                 |
| `@lernu/infra-tooling/errors`     | `ExpectedError` / `ValidateError` / `LookUpError` / `errorMessage()`                                       |
| `@lernu/infra-tooling/rate-limit` | `checkIpLimit` / `recordFailedIp` / `clearIp` / `getRequestIp` / `configureIpLimiter`（内存 Map，单实例）  |
| `@lernu/infra-tooling/locale`     | `detectLocale(acceptLanguage, {supportedLocales, defaultLocale})` + `handleLocaleProxy()`（Next proxy 用） |
| `@lernu/infra-tooling/db`         | `createPrismaClient(ClientCtor, connectionString)`——adapter 构造 + beforeExit 断开工厂                     |
| `@lernu/infra-tooling/env`        | `isServerBuildPhase()`——next build 阶段跳过 zod 校验的判定                                                 |

## 配置契约

- **依赖**：winston、@prisma/adapter-pg；peer `next`（仅 `locale.ts` 的 proxy 用）。
- **禁止** import better-auth / 业务 Prisma client（generated client 是 app 专属，用 `createPrismaClient` 工厂注入）。
- **db 工厂不持有任何连接字符串**——由消费 app 的 env 传入。
- **locale 检测是 4 个 app 的 proxy 单一真源**：新增 app 或改检测逻辑只改这里，禁止在 app 里复制 `detectLocale`/cookie 逻辑。

## 维护

| 你改了             | 必须同步                                                                               |
| ------------------ | -------------------------------------------------------------------------------------- |
| logger/errors/限流 | 消费端（learn-everything/languages/together + learn-ai）的 re-export stub 保持指向本包 |
| locale 检测        | 4 个 app 的 `proxy.ts`（只调 `handleLocaleProxy`，无本地逻辑）                         |
| 新增导出           | 本表 + 消费端 package.json（transpilePackages 已在）                                   |
