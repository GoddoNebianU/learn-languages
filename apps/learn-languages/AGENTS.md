# LEARN-LANGUAGES

全栈语言学习平台,集成 AI 翻译、词典和 TTS。Next.js 16 App Router + PostgreSQL + better-auth + next-intl。扁平功能开关,默认全开,可单独禁用。

所有详细文档在 [`docs/AGENTS.md`](./docs/AGENTS.md) — 按主题索引、内容边界、快速导航、项目理念均在其中。

## 约定

- 每个完整的改动之后都要 git commit
- 每次改动后检查文档与代码是否对齐,有偏差就同步更新（文档包括 `docs/`、`README.md`、`README.zh-CN.md`）
- 数据库 schema 有变更时,git push 之前要先 `prisma db push` 到 `.env` 和 `.env.production` 两个数据库
- 所有 `.ts` / `.tsx` 文件不超过 **400 行**；超出则按职责拆分（`pnpm lint:max-lines` 检查）
- **公开内容对未登录用户开放**：课程浏览/详情/课文、牌组探索、字母表不需要登录。AI 功能（翻译、词典、阅读、TTS）和个人内容（我的牌组、收藏、背单词、课程编辑）需要登录。
- **所有 AI 调用必须经过 `callAI` 网关**（`src/lib/ai/gateway.ts`）。`callAI` 统一处理认证→缓存→限流→日志。禁止在 action 中直接调 LLM/TTS 服务。加新 AI 功能只需调 `callAI(operation, params, forceRefresh, executor)`。
- **所有 server action 必须有认证检查**。调用 `getCurrentUserId()` / `callAI()` / `verifyAdminSession()` 等认证函数，或在文件/函数上方加 `// @public` 标记（`pnpm lint:auth` 检查）。
- **所有 API 路由必须校验 ownership**（GET 也不例外，私有内容不返回给非所有者）。请求体必须用 Zod 校验。
- **schema 中不允许裸 FK**（如 `deckId Int?`）。必须用 Prisma relation + `onDelete` 规则。

## 命令

```bash
pnpm dev              # 开发服务器
pnpm build            # 生产构建
pnpm lint             # ESLint
pnpm lint:auth        # 认证检查（server action 是否有 auth）
pnpm lint:i18n        # i18n 死键检查（基线制）
pnpm lint:max-lines   # 文件行数检查（≤400）
```
