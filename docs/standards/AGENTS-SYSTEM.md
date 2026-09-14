# AGENTS.md 体系规范（AGENTS-SYSTEM）

生命周期: 长期

改任何 AGENTS.md / docs 文档前，先读完本文件。规范由 `pnpm lint:docs` + `pnpm docs:sync --check` 机器强制（校验器：`scripts/lint/check-docs.ts`，同步器：`scripts/docs-sync.ts`）。

## 使命与阅读协议

AGENTS.md 的唯一使命：**让任何 agent 或人，在不读代码的情况下，做出和熟悉本仓库的人一样的决策**。它不是文档库，是操作系统的内存布局。

三层结构，冲突时**地方法优先**（L2 > L1 > L0）：

| 层级 | 文件                                       | 职责                                        | 预算（行） |
| ---- | ------------------------------------------ | ------------------------------------------- | ---------- |
| L0   | 根 `AGENTS.md`                             | 宪法：形状/纪律/分层/路由表/跨切面摘要      | ≤120       |
| L1   | `apps/*/AGENTS.md`、`packages/*/AGENTS.md` | 地方法：本 app/pkg 特有，跨切面只链接不转述 | ≤160       |
| L2   | 更深的 `**/AGENTS.md`                      | 局部不变量：机制/锋利边缘/就地流程          | ≤250       |
| ops  | `docs/ops/*.md`、`docs/standards/*.md`     | 特定时刻才读的完整 runbook/规范             | ≤250       |

L0 每个 session 自动注入——每行都是全仓库最贵的行；L2 只在进入目录时读，可以容纳细节。超预算的逃生阀唯一：文件内 `<!-- docs-budget-exemption: 理由 -->`，lint 放行并**计数上报**——豁免必须被看见。L2 ≤250 是有意的宽松头部空间（实际最大用量 57 行）——重新评估条件：单份 L2 撞到 200+ 行，或出现第三份超过 120 行的 L2。

## 内容六分类与安置协议

每写一行手写内容前，先问能不能变成机器领地。变不成，才配手写：

| 类                 | 定义                           | 归宿                                                    |
| ------------------ | ------------------------------ | ------------------------------------------------------- |
| A 可机械化约束     | 能写成 lint 的规则             | 代码（`scripts/lint/`）；文档只留一行 + 强制者名        |
| B 不可机械化硬约束 | 写不成 lint，违反必炸          | L0/L1 `## 硬约束`，每条标注（强制者:`x`）或（⚠ 未强制） |
| C 机制知识         | 非显而易见的「它实际怎么运作」 | 距代码最近的 L2（没有就建），形态：现象 → 机制 → 处方   |
| D 锚定决策         | 「为什么不是 X」，防好心人翻案 | L0/L1 决策表述：决策 — 为什么 — 重新评估条件            |
| E 导航/清单        | 在哪、有什么、跑什么命令       | 生成块（见下）或 L0 任务路由表；禁手写                  |
| F 操作流程         | 部署/迁移/回滚，特定时刻才读   | `docs/ops/`，头部声明生命周期                           |

新知识出现的强制路由：能写成 lint → 写 lint；违反会炸 → 硬约束条目；是机制 → 就近 L2；是决策 → 带重新评估条件；是流程 → ops（`生命周期: 窗口 <事件> <YYYY-MM-DD>`，到期 lint 直接 fail）；可从代码推导 → **不写**。禁止 append-only 笔记——git 是历史，文档是现在；知识必须被安置，不允许被堆积。

## 模板要点

- **L1（apps）** 必备：`## 硬约束`（每条顶层 bullet 标注强制者或 ⚠ 未强制）、`## 维护` 表（你改了 → 必须同步哪一节）、`<!-- generated:commands -->` 块。packages 的 L1 无模板强制，预算与纪律同守。
- **L2** 头部必备 `Scope:` 行（覆盖范围 + 冲突时优先于 L1 的声明）。
- **ops** 头部必备 `生命周期:` 行：`长期` 或 `窗口 <事件> <YYYY-MM-DD>`（窗口过期即 fail——runbook 不是永久居民）。

## 生成块契约

```
<!-- generated:commands -->        ← 就近 package.json scripts，执行列即描述
<!-- generated:constants(src="src/config/app.ts") -->
                                   ← 源文件单行 export const；值列是机器领地，
                                      「含义」列是人工领地（按常量名合并保留）
<!-- generated:agents-map -->      ← 全仓 AGENTS.md 清单（本文件末尾）
```

契约：命令/值列人工改动会被 `pnpm docs:sync` 覆盖；`constants` 的含义列重新生成时保留，新常量含义留空（提示补全）。`pnpm docs:sync` 写入，`pnpm lint:docs` 内含 `--check` 防脱节。

## 八项校验（`pnpm lint:docs`）

| #   | 检查                                                                            | 消灭的腐烂           |
| --- | ------------------------------------------------------------------------------- | -------------------- |
| 1   | markdown 相对链接目标存在 + 锚点命中标题（归一化前缀匹配）                      | 死链                 |
| 2   | 层级预算（L0≤120 / L1≤160 / L2≤250 / ops≤250），豁免计数上报                    | 超限靠自觉           |
| 3   | prose 反引号路径指针磁盘存在（相对文件逐级向上解析；`file.ts:80` 行号后缀豁免） | 改了文件名没人改文档 |
| 4   | `pnpm <script>` 存在于 package.json scripts 或白名单                            | 命令幻觉             |
| 5   | 冒号脚本名（`lint:*` / `db:*`…）真实存在；L1 硬约束逐条强制者/⚠ 标注            | 文档承诺不存在的守卫 |
| 6   | 结构完整（L1 三件套 / L2 Scope / ops 生命周期）                                 | 模板漂移             |
| 7   | 墓碑短语（`已废弃`/`待清理`/`TODO` 等，行内代码豁免）                           | 过时内容滞留         |
| 8   | 生成块与代码零脱节（docs-sync --check）                                         | 常量/命令表脱节      |

锚点约定：链接锚点允许**归一化前缀缩写**（`#部署铁律` 可命中 `## 部署铁律（…）`）。

## 决策与墓碑

- 锚定决策必须带**重新评估条件**——没有触发条件的决策是教条；条件到了就翻案，或写明为什么不翻。
- 墓碑禁令：过时内容当场删除（建 issue 追踪债务），永不写「留着无害」。lint #7 机器强制。
- 写作准入三问：防止错误？省搜索？锚定决策？三者皆否 → 删。

## 文件地图

<!-- generated:agents-map -->

| 文件                                                | 层级 | 主题                                          |
| --------------------------------------------------- | ---- | --------------------------------------------- |
| `AGENTS.md`                                         | L0   | 学一切 · LERNU.CC                             |
| `apps/learn-ai/AGENTS.md`                           | L1   | LEARN-AI · AI 网关服务（Hono）                |
| `apps/learn-everything/AGENTS.md`                   | L1   | LEARN-EVERYTHING · 学一切                     |
| `apps/learn-languages/AGENTS.md`                    | L1   | LEARN-LANGUAGES                               |
| `apps/learn-languages/docs/course-design/AGENTS.md` | L2   | 课程设计研究文档                              |
| `apps/learn-languages/scripts/AGENTS.md`            | L2   | scripts — 内容生成与工具管线                  |
| `apps/learn-languages/src/components/ui/AGENTS.md`  | L2   | src/components/ui — 查词与讲解交互体系        |
| `apps/learn-languages/src/lib/grammar/AGENTS.md`    | L2   | src/lib/grammar — 语法板块内容结构与 RTL 机制 |
| `apps/learn-music/AGENTS.md`                        | L1   | LEARN-MUSIC · 学音乐                          |
| `apps/learn-music/src/lib/AGENTS.md`                | L2   | src/lib — 业务逻辑与音频流水线                |
| `apps/learn-sciences/AGENTS.md`                     | L1   | LEARN-SCIENCES · 学科学                       |
| `apps/learn-together/AGENTS.md`                     | L1   | LEARN-TOGETHER · 学一起                       |
| `apps/learn-together/src/lib/AGENTS.md`             | L2   | src/lib — 底层机制与锋利边缘                  |
| `apps/learn-together/src/modules/AGENTS.md`         | L2   | src/modules — 三层纪律、测试纪律与 sync 语义  |
| `packages/auth-tooling/AGENTS.md`                   | L1   | @lernu/auth-tooling                           |
| `packages/design-system/AGENTS.md`                  | L1   | @goddonebianu/design-system                   |
| `packages/infra-tooling/AGENTS.md`                  | L1   | @lernu/infra-tooling                          |
| `packages/shared-business/AGENTS.md`                | L1   | @lernu/shared-business                        |
| `secrets/AGENTS.md`                                 | L2   | secrets/ — 部署密钥与基础设施配置             |

<!-- /generated:agents-map -->
