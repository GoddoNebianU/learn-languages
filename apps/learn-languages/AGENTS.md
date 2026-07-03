# LEARN-LANGUAGES

全栈语言学习平台。AI 翻译、词典、TTS、课程系统、牌组背单词。Next.js 16 App Router + PostgreSQL + better-auth + next-intl。

## 提交前必跑

```bash
pnpm lint             # ESLint
pnpm lint:auth        # server action 认证检查
pnpm lint:ai-gateway  # AI 调用是否走 callAI 网关
pnpm lint:i18n        # i18n 死键检查
pnpm lint:max-lines   # 文件 ≤400 行
pnpm build            # 构建
```

**CI 自动执行以上全部检查。本地提交前也应跑一遍。**

## push 后必查

```bash
gh run list --limit 1   # 查 CI 是否通过
```

**push 后必须等 CI 通过才能认为任务完成。CI 失败必须立即修复。**

## 约定

- 每次完整改动后 git commit
- 改动后检查文档与代码是否对齐
- schema 变更时先 `prisma db push` 到 `.env` 和 `.env.production` 两个库
- `.ts` / `.tsx` 不超过 400 行
- 公开内容对未登录用户开放；AI 功能和个人内容需要登录
- **所有 AI 调用必须经过 `callAI` 网关**（`src/lib/ai/gateway.ts`）。禁止在 action 中直接 import `src/lib/ai/` 下的 orchestrator/llm/tts。`lint:ai-gateway` 检查
- **所有 server action 必须有认证检查**（`getCurrentUserId` / `callAI` / `verifyAdminSession`）。公开函数用 `// @public` 标记。`lint:auth` 检查
- **所有 API 路由必须校验 ownership**（GET 也不例外）。请求体用 Zod 校验
- **schema 中不允许裸 FK**。必须用 Prisma relation + `onDelete` 规则
- AI 相关代码统一在 `src/lib/ai/`（gateway、llm、tts、orchestrators）。不再使用 `bigmodel/` 或 `providers/llm|tts`

## 命令

```bash
pnpm dev              # 开发服务器
pnpm build            # 生产构建
pnpm lint             # ESLint
pnpm lint:auth        # 认证检查
pnpm lint:ai-gateway  # AI 网关检查
pnpm lint:i18n        # i18n 死键检查
pnpm lint:max-lines   # 文件行数检查
```

## 文档

详细文档在 `docs/` 目录，索引见 [`docs/AGENTS.md`](./docs/AGENTS.md)。
