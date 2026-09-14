# src/components/ui — 查词与讲解交互体系

Scope: `src/components/ui/**` 与点词交互全链路（`src/hooks/` 的 `useExplainStream` / `useDictionaryLookup`、lesson 页的 `LessonExplorerOverlay` / `useLessonWordExplorer`、`src/app/api/explain/stream`）。冲突时本文件优先于 app `AGENTS.md`（L1）；L1 只保留一句话指针。

## 双面板浮窗（课程页点词）

- 课程页对话/文章中点词弹出 `LessonExplorerOverlay`：左侧 `DictionaryPanel` 查词、右侧 `TextExplainerPanel` 讲解该词所在的句子（对话行）或段落（文章段）
- `DictionaryPanel` 从 `DictionaryModal` 抽取，两者共享同一面板组件

## 讲解流（SSE）

- 讲解输出为 Markdown（翻译 / 句型句式 / 逐词变形 / 补充讲解四部分），走 `/api/explain/stream`（SSE），客户端 `useExplainStream` 增量渲染——用户看到文字逐 token 出现；缓存命中时整条一次性返回
- 流式路由**内联复刻 callAI 关注点**（认证 `getCurrentUserId` → 限流 → 缓存 → DeepSeek `stream:true` → 累积 → 写缓存）——因为 `callAI` 是同步的、不支持流式
- 讲解的文本单元 = 对话行 `line.text`（对话）或 markdown `<p>` 段落（文章），由 `ClickableWords` 的 `context` 参数自动携带

## 场景分派

- 课程页用 `useLessonWordExplorer`（双面板浮窗）；背诵用 `useDictionaryLookup`（单词典浮窗）
