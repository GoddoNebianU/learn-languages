# scripts — 内容生成与工具管线

Scope: `apps/learn-languages/scripts/**`（model-bakeoff / seed / lint / courses 全部脚本）。冲突时本文件优先于 app L1；本文件不复述 L1 的 lint 纪律（见 L1「任务完成流程」）。

> **课程生成已迁出**：course-gen 管线（syllabus / 课时 / 词汇 / 性别 / 插图生成 + 课程包打包）现居独立仓库 `~/Code/course-generator`（CLI：`coursegen`），与本仓库零代码耦合——唯一耦合点是课程包 zip 与双仓 vendored 契约（`contracts/course-package.schema.json`）。产出 zip 放本 app `course-packages/`，由下表 `courses` 工具在编译期解包。再生成/新课程流程见该仓库 README。原 `shared/` 公共客户端（llm-client / image-client / chunk / cli / run-logger）已随迁出删除，副本由 course-generator 持有。

## 工具地图

| 工具          | 入口                                                              | 产出 / 用途                                                                                                      | 运行时消费方                                 |
| ------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| courses       | `courses/unpack-courses.ts`（postinstall / dev / build 自动执行） | `course-packages/*.zip` → 契约+校验和校验后解包到 `src/data/courses/` + `public/courses/`（gitignored 派生数据） | `src/modules/course/course-data.ts`          |
| model-bakeoff | `run-bakeoff.ts`                                                  | 模型选型对比报告（一次性工具，自包含 LLM 客户端）                                                                | 无（选型时人工消费）                         |
| seed          | `seed-test-cards.ts`（配 `test-cards-data.json`）                 | dev DB 测试牌组播种（自包含 LLM 客户端）                                                                         | `DEEPSEEK_API_KEY` + `DATABASE_URL` 手动运行 |

## 课程包管线细节（courses 工具的完整语义）

- `postinstall` 与 `dev`/`build` 前置步骤自动运行 `pnpm unpack:courses`：契约校验（Ajv + schemaVersion）+ sha256 校验和通过后解包 zip 到 `src/data/courses/{slug}/` 与 `public/courses/{slug}/illustrations/`（两目录 gitignore，是编译期派生产物，勿手改；再生成/新课程一律走 course-generator 仓）
- 解包时 zip 内 `lessons/` 拍平、`meta.json` 从包 manifest 派生，运行时加载器（`src/modules/course/course-data.ts`）零改动
- 两仓唯一耦合点：`contracts/course-package.schema.json`（双仓字节一致的 vendored 副本，schemaVersion 不匹配即编译期失败）；`tests/course-packages.test.ts` 同时锁住「契约 ⇄ 运行时 zod schema」不漂移
- 插图约定：每课 JSON 可有 `illustration: { path, alt }`（可选），PNG 为 `public/courses/{slug}/illustrations/{lesson-id}-{dialogue|article}.png`（512×512，FLUX 生成）；风格统一与人物一致性由生成仓库的 `ILLUSTRATION_STYLE_BASE` 常量和 per-course 角色名册（roster.json，随包分发）保证
- 新增语言全流程见 [`docs/course-design/AGENTS.md`](../docs/course-design/AGENTS.md)

课程设计研究参考资料见 [`docs/course-design/AGENTS.md`](../docs/course-design/AGENTS.md)。

## 管线纪律

- 课程包 zip 是**入库资产**——直接 git 提交（解包产物 gitignore）；更新包后须 review 再提交；重新生成会覆盖手工修订
- 幂等：courses 解包为全量替换；model-bakeoff / seed 一次性或幂等运行
- 新增管线放对应子目录 + 本文件「工具地图」登记一行；需要 LLM 客户端时自包含引入（原 shared/ 已删除，课程生成侧副本在 course-generator）
