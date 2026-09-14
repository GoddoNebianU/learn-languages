# scripts — 内容生成与工具管线

Scope: `apps/learn-languages/scripts/**`（model-bakeoff / seed / lint / courses 全部脚本）。冲突时本文件优先于 app L1；本文件不复述 L1 的 lint 纪律（见 L1「任务完成流程」）。

> **课程生成已迁出**：course-gen 管线（syllabus / 课时 / 词汇 / 性别 / 插图生成 + 课程包打包）现居独立仓库 `~/Code/course-generator`（CLI：`coursegen`），与本仓库零代码耦合——唯一耦合点是课程包 zip 与双仓 vendored 契约（`contracts/course-package.schema.json`）。产出 zip 放本 app `course-packages/`，由下表 `courses` 工具在编译期解包。再生成/新课程流程见该仓库 README。原 `shared/` 公共客户端（llm-client / image-client / chunk / cli / run-logger）已随迁出删除，副本由 course-generator 持有。

## 工具地图

| 工具          | 入口                                                              | 产出 / 用途                                                                                                      | 运行时消费方                                 |
| ------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| courses       | `courses/unpack-courses.ts`（postinstall / dev / build 自动执行） | `course-packages/*.zip` → 契约+校验和校验后解包到 `src/data/courses/` + `public/courses/`（gitignored 派生数据） | `src/modules/course/course-data.ts`          |
| model-bakeoff | `run-bakeoff.ts`                                                  | 模型选型对比报告（一次性工具，自包含 LLM 客户端）                                                                | 无（选型时人工消费）                         |
| seed          | `seed-test-cards.ts`（配 `test-cards-data.json`）                 | dev DB 测试牌组播种（自包含 LLM 客户端）                                                                         | `DEEPSEEK_API_KEY` + `DATABASE_URL` 手动运行 |

课程设计研究参考资料见 [`docs/course-design/AGENTS.md`](../docs/course-design/AGENTS.md)。

## 管线纪律

- 课程包 zip 是**入库资产**——直接 git 提交（解包产物 gitignore）；更新包后须 review 再提交；重新生成会覆盖手工修订
- 幂等：courses 解包为全量替换；model-bakeoff / seed 一次性或幂等运行
- 新增管线放对应子目录 + 本文件「工具地图」登记一行；需要 LLM 客户端时自包含引入（原 shared/ 已删除，课程生成侧副本在 course-generator）
