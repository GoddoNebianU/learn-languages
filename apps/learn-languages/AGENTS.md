# LEARN-LANGUAGES

全栈语言学习平台。AI 翻译、词典、TTS、课程系统、牌组背单词。Next.js 16 App Router + PostgreSQL + better-auth + next-intl。

## 约定

- 每次完整改动后 git commit
- 改动后检查文档与代码是否对齐
- schema 变更时先 `prisma db push` 到 `.env` 和 `.env.production` 两个库
- `.ts` / `.tsx` 不超过 400 行（`pnpm lint:max-lines`）
- 公开内容对未登录用户开放；AI 功能和个人内容需要登录
- **所有 AI 调用必须经过 `callAI` 网关**（`src/lib/ai/gateway.ts`），统一处理认证→缓存→限流→日志
- **所有 server action 必须有认证检查**（`pnpm lint:auth` 检查）。公开函数用 `// @public` 标记
- **所有 API 路由必须校验 ownership**（GET 也不例外）。请求体用 Zod 校验
- **schema 中不允许裸 FK**。必须用 Prisma relation + `onDelete` 规则

## 命令

```bash
pnpm dev              # 开发服务器
pnpm build            # 生产构建
pnpm lint             # ESLint
pnpm lint:auth        # 认证检查（server action 是否有 auth）
pnpm lint:i18n        # i18n 死键检查（基线制）
pnpm lint:max-lines   # 文件行数检查（≤400）
```

## 文档

详细文档在 `docs/` 目录，索引见 [`docs/AGENTS.md`](./docs/AGENTS.md)。
