# 课程设计研究文档

Scope: `docs/course-design/**`（研究文档与 course-gen 流水线的对接）。冲突时本文件优先于 app L1。

本目录存放基于联网调研整理的语言课程设计研究文档，作为 `scripts/course-gen/` 课程生成脚本的**权威参考资料**。脚本会读取 `scripts/course-gen/language-profiles/{lang}.json`，后者是从这些研究文档提炼出的结构化教学档案。

## 目录

### [`uyghur/`](./uyghur/) — 维吾尔语零基础课程研究（A1，中文母语者）

共 11 份文档，覆盖：教学法 / 语言概览 / 字母发音 / 语法 / 中国学习者难点 / 词表 / 情景对话 / 教材资源 / 16 周课程路径 / 单课教案模板。

入口：[`uyghur/00-README-总览与阅读指南.md`](./uyghur/00-README-总览与阅读指南.md)

对应的结构化教学档案：[`../../scripts/course-gen/language-profiles/uyghur.json`](../../scripts/course-gen/language-profiles/uyghur.json)

## 研究如何影响代码

| 研究产出                                                  | 代码消费点                                               |
| --------------------------------------------------------- | -------------------------------------------------------- |
| `uyghur/02-语言学概览.md` → 文字系统 + 元音和谐           | `language-profiles/uyghur.json` 的 `scriptEnforcement`   |
| `uyghur/03-字母教学策略.md` + `04-语法重点.md` → 教学顺序 | `language-profiles/uyghur.json` 的 `teachingPrinciples`  |
| `uyghur/05-中国学习者难点.md` → 负迁移处方                | `language-profiles/uyghur.json` 的 `learnerDifficulties` |
| `uyghur/06-核心词汇表.md` → A1 必教 200 词                | `language-profiles/uyghur.json` 的 `coreVocabulary`      |
| `uyghur/06b-情景对话库.md` → 10 个核心对话                | `language-profiles/uyghur.json` 的 `coreDialogues`       |
| `uyghur/08-16周课程路径.md` → 章节编排                    | `src/data/courses/uyghur2/syllabus.json`                 |

## 如何为本语言新增研究

1. 在 `docs/course-design/{lang}/` 下撰写研究文档（建议参考 `uyghur/` 的 10 文档结构）
2. 在 `scripts/course-gen/language-profiles/{lang}.json` 提炼结构化档案
3. 运行 `npx tsx scripts/course-gen/generate-syllabus.ts --lang {Lang}` 生成或修订 syllabus
4. 运行 `npx tsx scripts/course-gen/generate-course.ts --course {slug}` 生成课时
