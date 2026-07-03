# 文档索引

## 文档清单

| 文档 | 负责 |
|------|------|
| [architecture.md](./architecture.md) | 目录结构、模块架构、技术栈、命令、反模式 |
| [config-and-auth.md](./config-and-auth.md) | 环境变量、能力系统、认证模式、管理后台、公开访问策略 |
| [ai-and-cache.md](./ai-and-cache.md) | AI 管道、AI Gateway（callAI）、缓存层、限流 |
| [pages-and-routing.md](./pages-and-routing.md) | 路由组、渲染模式、认证保护、i18n |
| [feature-pages.md](./feature-pages.md) | 功能页详解：牌组、课程、词典、阅读 |
| [components-and-design-system.md](./components-and-design-system.md) | 业务组件、设计系统 |
| [data-model.md](./data-model.md) | Prisma schema、实体关系、关键字段 |
| [principles.md](./principles.md) | 开发原则 |

## 快速导航

- **改业务逻辑** → architecture.md + 对应 `src/modules/{name}/`
- **改配置/认证** → config-and-auth.md
- **加 AI 功能** → ai-and-cache.md（必须走 `callAI` 网关）
- **加/改页面** → pages-and-routing.md 或 feature-pages.md
- **加/改 UI** → components-and-design-system.md
- **查数据模型** → data-model.md

## 约定

- 每个文档 ≤ 400 行
- 同一主题只在一个文档展开
- 文档与代码同步更新
