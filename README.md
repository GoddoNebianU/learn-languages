# Learn Languages

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white)](https://hono.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)

一个开源、可自托管的多语言学习平台。它内置了 Bun + Hono 后端 API、React 单页应用、完整的账号认证体系，以及一系列 AI 辅助学习工具。

## 界面预览

| 课程目录                                                                       | 课时学习                                                                          |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| ![课程目录：法语、意大利语、拉丁语与维吾尔语课程卡片](screenshots/courses.png) | ![法语第 1 课的对话正文，含角色、音标与逐句中译](screenshots/lesson-dialogue.png) |

![移动端课程列表](screenshots/courses-mobile.png)

> 截图使用仓库内置的课程数据；AI 翻译、词典与语音功能需要配置相应的 API 密钥。

## 功能特性

- **卡组与闪卡** — 基于间隔重复的复习方式，支持卡片管理
- **课程与课时** — 结构化的课程，涵盖阅读、词汇与语法
- **词典与翻译** — AI 驱动的查词、翻译与音标（IPA）
- **语音朗读（TTS）** — 朗读单词、句子与课文
- **AI 讲解** — 针对选中文本的流式讲解
- **语法参考** — 支持从右到左（RTL）书写的语法章节与表格
- **账号系统** — 邮箱/密码登录、邮箱验证、密码重置、API 密钥
- **双语界面** — 英语与简体中文

## 技术栈

| 层次     | 选择                                                           |
| -------- | -------------------------------------------------------------- |
| 运行时   | [Bun](https://bun.sh)                                          |
| 后端     | [Hono](https://hono.dev)                                       |
| 前端     | React 19 + Vite 8 + TanStack Router/Query                      |
| 样式     | Tailwind CSS v4 + Radix UI 基础组件（共享设计系统）            |
| 数据库   | PostgreSQL + Prisma 7（`@prisma/adapter-pg`）                  |
| 认证     | [better-auth](https://www.better-auth.com)，使用 Prisma 适配器 |
| 数据校验 | Zod 4                                                          |

## 仓库结构

```
apps/server          Bun + Hono 后端：认证、语言 API、AI、SPA 托管
apps/web-lang        Vite + React SPA：学习工具与认证页面
packages/design-system   表现层 UI 基础组件
packages/i18n            语言常量、Cookie 辅助函数、极简 i18n
packages/config          共享的 TypeScript / Vite 配置
docs/                    架构与自托管说明
```

用于生成课程包的配套 CLI 位于单独的仓库：[`learn-languages-course-generator`](https://github.com/GoddoNebianU/learn-languages-course-generator)。

## 快速开始

### 环境要求

- Bun 1.4+
- PostgreSQL 14+

### 安装与运行

```bash
bun install

cp apps/server/.env.example apps/server/.env
# 编辑 apps/server/.env：DATABASE_URL、BETTER_AUTH_SECRET、SMTP_*、LLM_API_KEY、TTS_API_KEY

cd apps/server
bun run db:generate
bun run db:push
cd ../..

bun run dev:server   # API 位于 http://localhost:43220
bun run dev:lang     # SPA 位于 http://localhost:43231（/api 代理到 :43220）
```

打开 <http://localhost:43231>。

## 环境变量

复制 `apps/server/.env.example` 并按需填写。

| 变量                    | 是否必填 | 用途                                                     |
| ----------------------- | -------- | -------------------------------------------------------- |
| `DATABASE_URL`          | 是       | PostgreSQL 连接字符串                                    |
| `BETTER_AUTH_SECRET`    | 是       | better-auth 签名密钥（可用 `openssl rand -hex 32` 生成） |
| `BETTER_AUTH_URL`       | 是       | 用户访问的公开源地址（如 `https://lang.example.com`）    |
| `EXTRA_TRUSTED_ORIGINS` | 否       | 逗号分隔的额外可信源，供 better-auth 使用                |
| `SMTP_*`                | 是       | 验证邮件与密码重置邮件                                   |
| `LLM_API_KEY`           | 是       | OpenAI 兼容的对话补全密钥                                |
| `LLM_API_URL`           | 是       | 对话补全接口地址                                         |
| `LLM_MODEL_NAME`        | 是       | 模型名称                                                 |
| `TTS_API_KEY`           | 是       | 文本转语音服务密钥                                       |
| `ENABLE_*`              | 否       | 功能开关（注册、个人资料、社交、邮件）                   |
| `WEB_ROOT`              | 生产环境 | 存放构建后 SPA 的目录（`apps/web-lang/dist`）            |

`apps/web-lang` 只会读取构建期的 `VITE_*` 变量。`VITE_BETTER_AUTH_URL` 为可选项，默认使用当前源地址。

## 构建与自托管

```bash
docker compose up -d --build
```

镜像会构建 SPA、运行 Bun 服务，并从同一个源地址同时提供两者。数据库配置、反向代理与环境变量说明见 [`docs/ops/SELF-HOSTING.md`](docs/ops/SELF-HOSTING.md)。与具体部署相关的值（主机、域名、镜像仓库）有意不入库。

## 质量检查

```bash
bun test
bun run typecheck
bun run build
bun run lint
bun run lint:auth-schema-drift
bun run lint:docs
```

## 许可证

[MIT](LICENSE) © 2026 GoddoNebianU
