# 课程设计研究文档

Scope: `docs/course-design/**`（研究文档与课程生成流水线（course-generator 仓）的对接）。冲突时本文件优先于 app L1。

本目录存放基于联网调研整理的语言课程设计研究文档，作为课程生成流水线的**权威参考资料**。流水线居独立仓库 course-generator（`~/Code/course-generator`，CLI：coursegen），其读取 `src/core/profile/{lang}.json` 结构化教学档案——后者是从这些研究文档提炼、随生成仓库维护的（研究文档本身留在本仓库，是内容层面的事实来源）。

## 目录

### [`uyghur/`](./uyghur/) — 维吾尔语零基础课程研究（A1，中文母语者）

共 11 份文档，覆盖：教学法 / 语言概览 / 字母发音 / 语法 / 中国学习者难点 / 词表 / 情景对话 / 教材资源 / 16 周课程路径 / 单课教案模板。

入口：[`uyghur/00-README-总览与阅读指南.md`](./uyghur/00-README-总览与阅读指南.md)

对应的结构化教学档案在生成仓库 course-generator 的 src/core/profile/uyghur.json（本仓库不再持有副本）。

## 研究如何影响代码

| 研究产出                                                  | 代码消费点                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `uyghur/02-语言学概览.md` → 文字系统 + 元音和谐           | course-generator 仓 src/core/profile/uyghur.json 的 `scriptEnforcement`                          |
| `uyghur/03-字母教学策略.md` + `04-语法重点.md` → 教学顺序 | course-generator 仓 src/core/profile/uyghur.json 的 `teachingPrinciples`                         |
| `uyghur/05-中国学习者难点.md` → 负迁移处方                | course-generator 仓 src/core/profile/uyghur.json 的 `learnerDifficulties`                        |
| `uyghur/06-核心词汇表.md` → A1 必教 200 词                | course-generator 仓 src/core/profile/uyghur.json 的 `coreVocabulary`                             |
| `uyghur/06b-情景对话库.md` → 10 个核心对话                | course-generator 仓 src/core/profile/uyghur.json 的 `coreDialogues`                              |
| `uyghur/08-16周课程路径.md` → 章节编排                    | 课程包内 syllabus.json（解包后为 `src/data/courses/uyghur2/syllabus.json`，gitignored 派生数据） |

## 如何为本语言新增研究

1. 在 `docs/course-design/{lang}/` 下撰写研究文档（建议参考 `uyghur/` 的 11 文档结构）
2. 在生成仓库 course-generator 的 src/core/profile/{lang}.json 提炼结构化档案
3. 运行 `coursegen syllabus --lang {Lang}`（或 `coursegen pipeline --course {slug} --lang {Lang}` 一键）生成课程并 `coursegen pack` 打包
4. 把产出的 `{slug}@{version}.zip` 放入本 app `course-packages/`（替换旧版本包），编译期自动解包生效
