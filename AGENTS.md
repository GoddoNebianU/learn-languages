# Learn Languages

这是一个 Bun 工作区。安装、生成客户端和启动步骤见 [README](README.md)。

- 服务入口是 `apps/server/src/index.ts`，路由在 `app.ts` 组装。身份取自服务端会话。浏览器和 API 同源。
- 前端在 `apps/web-lang`。按功能组织页面，复用 `src/ui`，用户文案同时维护英文和简体中文。
- 课程生成器在 `apps/coursegen`。生成器和应用通过 `packages/course` 共享结构。课程 ID 和课时 ID 关联学习进度。实验性生成请使用临时工作区，避免覆盖人工审校内容。
- 数据库定义在 `apps/server/prisma/schema.prisma`。结构变更随附经过审阅的迁移。测试使用临时数据库，生产凭据留在服务器。
- 常规验证运行 `bun run check`。涉及认证、数据库、课程阅读或打包时再运行 `bun run test:e2e`。部署说明见 [docs/deploy.md](docs/deploy.md)。

按职责划分代码，优先删除无用分支。新接口直接更新调用方和测试。
