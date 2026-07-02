# 文档索引

本目录是 learn-languages 项目的详细文档。根目录 [`AGENTS.md`](../AGENTS.md) 是精简入口,详细内容在此。8 个文档,各司其职,无内容重叠。

## 内容边界

每个文档有明确的职责范围。**同一主题只在一个文档详细展开,其他文档只引用不重复。**

| 文档 | 负责内容 | 不负责 → 指向 |
|------|----------|--------------|
| [principles.md](./principles.md) | 项目原则: 为什么存在、核心原则 (分层/鉴权/校验/i18n/日志/缓存/400 行)、不做什么 | 实现细节 → 各专题文档 |
| [architecture.md](./architecture.md) | 目录结构、模块架构 (Action-Service-Repository)、模块拆分模式 (course 范例)、lib/ 非配置集成层、Server/Client 通用约定、反模式、命令、运行时陷阱、技术栈 | 认证/配置 → config-and-auth;AI 管道+缓存 → ai-and-cache;数据模型 → data-model;页面 → pages-and-routing;组件 → components-and-design-system |
| [data-model.md](./data-model.md) | Prisma schema、实体关系图、所有模型字段、Deck.source/ChapterItem.deckId 松耦合、枚举、索引约定、schema 同步 | 业务模块如何用 → architecture;具体页面查询 → pages-and-routing/feature-pages |
| [config-and-auth.md](./config-and-auth.md) | 环境变量、能力系统 (4 个功能开关)、认证模式 (single/multi)、**公开访问策略 (isLoggedIn 模式)**、管理后台、密钥掩码 | action 如何调认证 → architecture (Action 模板);页面如何守卫 → pages-and-routing |
| [ai-and-cache.md](./ai-and-cache.md) | AI 管道实现 (dictionary/translator/reading)、**AI 缓存机制 (5 个 operation)**、TTS 缓存与 useAudioPlayer、SpeakButtons 集成、forceRefresh 机制、共享依赖、`"use server"` 类型限制 | 页面如何调用 → pages-and-routing/feature-pages;模块层 → architecture;SpeakButtons 组件定义 → components-and-design-system |
| [pages-and-routing.md](./pages-and-routing.md) | 路由组 (含 `/courses/[id]/edit` + `/courses/[id]/lesson/[itemId]`)、4 种渲染模式、同目录组件约定、**认证保护 (含公开访问)**、i18n namespace 映射、关键数据流 | 复杂功能页详情 → feature-pages;认证机制 → config-and-auth;组件定义 → components-and-design-system |
| [feature-pages.md](./feature-pages.md) | 复杂功能页详解: **Courses (含编辑器 5 文件 + 课文 + DictionaryModal + ClickableWords)**、Decks (Deck.source 两标签 + DeckCard)、Dictionary (SpeakButtons 统一)、SRT、Memorize (SpeakButtons 取代内联)、Reading | 通用页面架构 → pages-and-routing;AI 实现+缓存 → ai-and-cache |
| [components-and-design-system.md](./components-and-design-system.md) | 业务组件 (layout/follow/ui)、**SpeakButtons (统一 TTS 组件)**、设计系统 (20 个 CVA 组件)、密度模式、AudioProgressBar 不存在说明 | 页面如何使用 → pages-and-routing/feature-pages |

## 快速导航

按任务找文档:

- **理解项目理念 / 为什么这么设计** → [principles.md](./principles.md)
- **改业务逻辑 / 加新模块** → [architecture.md](./architecture.md) (模块架构) + 对应模块的 `src/modules/{name}/`
- **改数据库 schema / 查字段含义** → [data-model.md](./data-model.md)
- **改配置 / 认证 / 公开访问策略** → [config-and-auth.md](./config-and-auth.md)
- **加 AI 功能 / 改缓存策略 / TTS 调度** → [ai-and-cache.md](./ai-and-cache.md)
- **加/改页面 / 改路由 / 改认证守卫** → [pages-and-routing.md](./pages-and-routing.md) (架构) 或 [feature-pages.md](./feature-pages.md) (复杂页)
- **改课程编辑器 / 课文页 / 查词弹窗** → [feature-pages.md](./feature-pages.md) Courses 章节
- **加/改 UI / 找 TTS 组件** → [components-and-design-system.md](./components-and-design-system.md) (SpeakButtons 是项目唯一 TTS 组件)
- **查命令** → [architecture.md](./architecture.md) 命令章节 (`pnpm lint:i18n`, `pnpm lint:max-lines` 等)
- **查反模式 / 陷阱 / 400 行限制** → [architecture.md](./architecture.md) (反模式 + 已知运行时陷阱) + [principles.md](./principles.md) "不做什么"

## 约定

- 每个文档控制在 **400 行**以内 (`pnpm lint:max-lines` 同样适用于 `.ts`/`.tsx`,文档主动遵守)
- **同一主题只在一个文档展开**,其他只引用链接 (避免内容重叠)
- 文档与代码同步更新——schema 重构、模块拆分、新增功能后必须同步对应文档
- 文档语言: **中文为主**,代码/路径/命令保持英文原样
- 文件命名: **全英文 kebab-case** (历史遗留的中文文件名已合并到 `principles.md`)
- 代码示例**无内联注释** (与项目代码风格一致)
