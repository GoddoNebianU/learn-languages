# Learn Languages

[English](README.en.md) · [课程制作](docs/courses.md) · [部署](docs/deploy.md) · [MIT](LICENSE)

一套可以自己部署的语言学习应用。内置法语、意大利语、拉丁语和维吾尔语课程，支持课文、对话、词汇、语法、练习、卡片复习、翻译和朗读。

![课程列表](screenshots/courses.png)

## 本地启动

使用 Bun 1.5.0、Node.js 24 LTS 和 PostgreSQL。以下命令使用本机 PostgreSQL 的默认用户。

```sh
bun install --frozen-lockfile
createdb learn_languages
cp apps/server/.env.example apps/server/.env
openssl rand -hex 32
```

把生成的随机值填入 `BETTER_AUTH_SECRET`。填写数据库连接、SMTP、模型和语音服务凭据。注册验证和找回密码通过 SMTP 发送。示例使用本地前端地址作为 `BETTER_AUTH_URL`。

```sh
(cd apps/server && bun run db:generate && bun run db:deploy)
bun run dev:server
```

另开终端运行 `bun run dev:lang`，访问 [localhost:43231](http://localhost:43231)。Vite 将 API 请求转发到端口 43220。

## 开发

| 位置           | 用途                                         |
| -------------- | -------------------------------------------- |
| apps/server    | Hono、Better Auth、Prisma、AI 服务、静态页面 |
| apps/web-lang  | React、TanStack Router 和 Query              |
| apps/coursegen | 大纲、课时、词汇、插图和课程包               |
| courses        | 应用直接读取的课程文件                       |
| packages       | 课程大纲和课时的共享结构                     |

`bun run check` 检查格式、测试、类型并构建前后端。浏览器测试需要 PostgreSQL 工具在 PATH 中，以普通用户运行。测试会新建并清除自己的临时集群，用内存收件箱接收验证链接。

```sh
(cd apps/server && bunx playwright install --only-shell chromium)
bun run test:e2e
```

![课时对话](screenshots/lesson-dialogue.png)
