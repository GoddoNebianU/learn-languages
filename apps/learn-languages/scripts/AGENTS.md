# scripts — 内容生成与工具管线

Scope: `apps/learn-languages/scripts/**`（library-gen / model-bakeoff / seed / lint / courses / shared 全部脚本）。冲突时本文件优先于 app L1；本文件不复述 L1 的 lint 纪律（见 L1「任务完成流程」）。

> **课程生成已迁出**：course-gen 管线（syllabus / 课时 / 词汇 / 性别 / 插图生成 + 课程包打包）现居独立仓库 `~/Code/course-generator`（CLI：`coursegen`），与本仓库零代码耦合——唯一耦合点是课程包 zip 与双仓 vendored 契约（`contracts/course-package.schema.json`）。产出 zip 放本 app `course-packages/`，由下表 `courses` 工具在编译期解包。再生成/新课程流程见该仓库 README。

## 工具地图

| 工具          | 入口                                                        | 产出 / 用途                                                                                             | 运行时消费方                                 |
| ------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| courses       | `courses/unpack-courses.ts`（postinstall / dev / build 自动执行） | `course-packages/*.zip` → 契约+校验和校验后解包到 `src/data/courses/` + `public/courses/`（gitignored 派生数据） | `src/modules/course/course-data.ts`          |
| library-gen   | `generate-articles.ts`                                      | `src/data/library/*.json`（分级文章库）                                                                 | `src/modules/library/library-data.ts`        |
| model-bakeoff | `run-bakeoff.ts`                                            | 模型选型对比报告（一次性工具）                                                                          | 无（选型时人工消费）                         |
| seed          | `seed-test-cards.ts`（配 `test-cards-data.json`）           | dev DB 测试牌组播种                                                                                     | `DEEPSEEK_API_KEY` + `DATABASE_URL` 手动运行 |

`shared/`（cli / chunk / llm-client / image-client / run-logger）是本仓库各管线的公共依赖，不独立运行；course-generator 仓库持有自己的副本，两处有意分叉（修 bug 时可考虑双向同步）。课程设计研究参考资料见 [`docs/course-design/AGENTS.md`](../docs/course-design/AGENTS.md)。

## 管线纪律

- 课程包 zip 与 library-gen 产出的 JSON 都是**入库资产**——zip 直接 git 提交（解包产物 gitignore），library-gen JSON 提交原文；生成后须 review 再提交；重新生成会覆盖手工修订
- LLM 调用经 `shared/llm-client.ts`（DeepSeek），生图经 `shared/image-client.ts`（FLUX）——不在各管线手写 fetch
- 幂等：已有产出的条目自动跳过（`--force` 强制重生成）；courses 解包为全量替换
- 新增管线放对应子目录 + 本文件「工具地图」登记一行；可复用逻辑进 `shared/`（3 处以上同样逻辑先抽共享）
