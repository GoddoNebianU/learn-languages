# src/lib/grammar — 语法板块内容结构与 RTL 机制

Scope: `src/lib/grammar/**` 与 `src/data/grammar/**`（语法板块的数据、加载与渲染机制）。冲突时本文件优先于 app `AGENTS.md`（L1）；L1 只保留一句话指针。

## 内容结构

- 内容以 JSON 存放在 `src/data/grammar/{lang}/`（`manifest.json` + `outlines/*.json` + `tables/*.json`），运行时经 `grammar-data.ts` 静态 import，`grammarPageSchema`（Zod，`grammar-schema.ts`）模块加载时 parse
- 路由：`/grammar`（语言选择）+ `/grammar/[language]`（章节目录，manifest 索引）+ `/grammar/[language]/[chapter]`（单章详情，`generateStaticParams` 枚举所有 manifest 条目）

## 新增语言四步

1. `src/app/(learn)/grammar/grammar-languages.ts` 把 `available` 设 true
2. 建 `src/data/grammar/{slug}/`
3. 在 `src/lib/grammar/` 加 `get{Lang}AllPages()` / `get{Lang}Manifest()`
4. 在 `[language]/page.tsx` 与 `[language]/[chapter]/page.tsx` 分派

## 老维文 RTL 机制

- 内容固定中文 + 内联老维文（不随 UI locale 切换）
- 老维文（阿拉伯字母区段）自动 RTL：`grammar-rtl.ts` 的 `UG_RE` + `segmentByScript()` 切分，`EnrichedText` 包 `<span dir="rtl" class="font-ug">`
- `font-ug` utility 由 `@lernu/shared-business/globals.css` 的 `--font-ug` 主题 token 生成（owner 侧机制见该包 `AGENTS.md`）；`.font-ug` 的字号/行高规则在本 app `src/app/globals.css`

## 命名冲突警告

课程模块内嵌的 `lesson.grammar`（课时 grammar markdown 字段，`course-content-schemas.ts`）与本板块**完全无关**——命名冲突但独立维护。
