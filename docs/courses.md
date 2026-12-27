# 制作课程

生成器和服务端读写同一份 `courses/<id>/`。大纲 `syllabus.json` 决定章节顺序，课时存放在 `lessons/<id>.json`。可选的 `roster.json` 记录人物，插图按 `illustrations/l01-dialogue.png` 和 `illustrations/l01-article.png` 命名。

## 生成并审阅

复制 `apps/coursegen/.env.example` 为同目录的 `.env`，设置 `DEEPSEEK_API_KEY`。插图还需要 `OPENROUTER_API_KEY`。这些命令会调用计费服务。

```sh
export COURSEGEN_WORKSPACE="$(mktemp -d)"
bun run coursegen syllabus --lang Spanish --learner Chinese --chapters 4
```

查看命令输出中的大纲路径，确认目标语言、章节难度和课程 ID。下面假设 ID 为 `spanish`。

```sh
bun run coursegen pipeline --course spanish --concurrency 4
bun run coursegen illustrations --course spanish --concurrency 2
bun run coursegen pack --course spanish --version 1.0.0
unset COURSEGEN_WORKSPACE
bun run coursegen import --from out/spanish@1.0.0.zip
bun test
```

已有大纲时，pipeline 会跳过有效课时，接着处理词汇。课文和对话在生成时已包含朗读音色。单步命令见 `bun run coursegen --help`。默认写入本仓库，单条命令的 `--workspace` 优先于环境变量。

## 发布

打包和导入无需密钥。ZIP 使用格式 2，内含大纲、全部课时、可选资源和带 SHA-256 校验值的 `course.json`。导入先校验再写入，目标目录已存在时会停止。更新已有课程时在独立工作区编辑，审阅差异后将需要的文件放回课程目录。

检查词汇、例句、答案、插图及从右到左的排版。课时 ID 在一门课程内唯一，发布后保持稳定。重启服务以刷新缓存。提交课程文件后由 CI 随应用发布。
