# @lernu/infra-tooling

lernu.cc monorepo 的**运行时基础设施**共享包：winston logger、预期错误体系、Prisma client 工厂、内存限流、locale 检测（proxy）。多 app 共用的单一真源——消费端只保留指向本包的 re-export stub。Ships TypeScript source（transpilePackages + tsx）。

## 导出（subpath，禁 barrel）

| 入口                                    | 内容                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@lernu/infra-tooling/logger`           | `logger`（winston 单例）+ `createLogger(context)`；dev console 彩色 / prod JSON + 可选文件                           |
| `@lernu/infra-tooling/errors`           | `ExpectedError` / `ValidateError` / `LookUpError` / `errorMessage()`                                                 |
| `@lernu/infra-tooling/rate-limit`       | `checkIpLimit` / `recordFailedIp` / `clearIp` / `getRequestIp` / `configureIpLimiter`（内存 Map，单实例）            |
| `@lernu/infra-tooling/locale`           | `detectLocale(acceptLanguage, {supportedLocales, defaultLocale})` + `handleLocaleProxy()`（Next proxy 用）           |
| `@lernu/infra-tooling/locale-constants` | `LOCALE_COOKIE` / `LOCALE_COOKIE_MAX_AGE`（零依赖 client-safe；locale cookie 名单一真源）                            |
| `@lernu/infra-tooling/db`               | `createPrismaClient(ClientCtor, connectionString)`——adapter 构造 + beforeExit 断开工厂                               |
| `@lernu/infra-tooling/env`              | `isServerBuildPhase()`——next build 阶段跳过 zod 校验的判定                                                           |
| `@lernu/infra-tooling/ai-contracts`     | `AiOperation` 类型 + `AIGatewayErrorCode` 联合 + `AIGatewayError` 类——learn-languages ↔ learn-ai HTTP 契约单一真源   |
| `@lernu/infra-tooling/ai-dto`           | AI wire DTO 单一真源（zod schema + 类型）：translator/tts/dictionary/explain 输出形状——两侧消费端只留 re-export stub |

## 配置契约

- **依赖**：winston、@prisma/adapter-pg、zod（仅 `ai-dto.ts` wire DTO 契约用）；peer `next`（仅 `locale.ts` 的 proxy 用）。
- **禁止** import better-auth / 业务 Prisma client（generated client 是 app 专属，用 `createPrismaClient` 工厂注入）。
- **db 工厂不持有任何连接字符串**——由消费 app 的 env 传入。
- **locale 检测是 4 个 app 的 proxy 单一真源**：新增 app 或改检测逻辑只改这里，禁止在 app 里复制 `detectLocale`/cookie 逻辑。各 app 的 `proxy.ts` 是 14 行薄包装（只调 `handleLocaleProxy`，传 app 自有的 `SUPPORTED_LOCALES`）——**有意保留包装而非 re-export**：locale 列表是 app 配置，不该下沉到本包；Next 16 对 convention 文件的 re-export 支持也无官方保证。重新评估条件：Next 官方文档化 proxy.ts re-export 行为。

## 维护

| 你改了             | 必须同步                                                                               |
| ------------------ | -------------------------------------------------------------------------------------- |
| logger/errors/限流 | 消费端（learn-everything/languages/together + learn-ai）的 re-export stub 保持指向本包 |
| locale 检测        | 4 个 app 的 `proxy.ts`（只调 `handleLocaleProxy`，无本地逻辑）                         |
| 新增导出           | 本表 + 消费端 package.json（transpilePackages 已在）                                   |
