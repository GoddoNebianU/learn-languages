# scripts — 内容生成与工具管线

Scope: `apps/learn-languages/scripts/**`（course-gen / library-gen / model-bakeoff / seed / lint / shared 全部脚本）。冲突时本文件优先于 app L1；本文件不复述 L1 的 lint 纪律（见 L1「任务完成流程」）。

## 工具地图

| 工具          | 入口                                                                                                                                      | 产出 / 用途                                                                      | 运行时消费方                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------- |
| course-gen    | `generate-syllabus.ts` → `generate-course.ts`（或 `generate-all.ts` 一键）；`generate-vocabulary.ts` / `generate-illustrations.ts` 分管线 | `src/data/courses/{slug}/`（syllabus + 课时 JSON + 插图 PNG + character-roster） | `src/modules/course/course-data.ts`          |
| library-gen   | `generate-articles.ts`                                                                                                                    | `src/data/library/*.json`（分级文章库）                                          | `src/modules/library/library-data.ts`        |
| model-bakeoff | `run-bakeoff.ts`                                                                                                                          | 模型选型对比报告（一次性工具）                                                   | 无（选型时人工消费）                         |
| seed          | `seed-test-cards.ts`（配 `test-cards-data.json`）                                                                                         | dev DB 测试牌组播种                                                              | `DEEPSEEK_API_KEY` + `DATABASE_URL` 手动运行 |

`shared/`（cli / chunk / llm-client / image-client / run-logger）是上述管线的公共依赖，不独立运行。course-gen 的权威参考资料与新增语言流程见 [`docs/course-design/AGENTS.md`](../docs/course-design/AGENTS.md)。

## 管线纪律

- 生成脚本产出的 JSON 是**入库资产**（git 提交、运行时直读），不是构建产物——生成后须 review 再提交；重新生成会覆盖手工修订
- LLM 调用经 `shared/llm-client.ts`（DeepSeek），生图经 `shared/image-client.ts`（FLUX）——不在各管线手写 fetch
- 幂等：已有产出的条目自动跳过（`--force` 强制重生成）；`generate-illustrations.ts --regen-roster` 重建角色名册
- 新增管线放对应子目录 + 本文件「工具地图」登记一行；可复用逻辑进 `shared/`（3 处以上同样逻辑先抽共享）
