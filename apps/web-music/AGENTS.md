# @lernu/web-music · 音乐工具

music.lernu.cc 的 Vite 8 + React 19 + TanStack Router SPA：音高回声、音高练习、录音机、锡笛指法。无认证、无数据库；后端只提供健康检查与静态产物。

## 目录

```
src/
├── routes/{index,pitch-echo,pitch-practice,recorder,tin-whistle}.tsx
├── components/{navbar,piano,recorder-fingering,tin-whistle-fingering,...}.tsx
├── lib/{audio,canvas,piano,use-mic-pitch,use-audio-file-pitch,...}.ts
└── locales/{en-US,zh-CN}.json
```

## 约束

- 浏览器音视频 API（Web Audio、MediaRecorder、canvas）保持源行为；清理 object URL 与 AudioContext。
- 设计系统原语 + `cn`；图标与通用代码硬约束见根 `AGENTS.md`「通用代码纪律」。
- i18n 规则见根 `AGENTS.md`「i18n」；本 app 文案在 `src/locales/en-US.json` / `src/locales/zh-CN.json`。

## 硬约束

- 音频 / canvas 资源必须在卸载时释放（⚠ 未强制）

## 命令

<!-- generated:commands -->

| 命令        | 执行                               |
| ----------- | ---------------------------------- |
| `dev`       | `vite --host 0.0.0.0 --port 43232` |
| `build`     | `tsc --noEmit && vite build`       |
| `preview`   | `vite preview`                     |
| `typecheck` | `tsc --noEmit`                     |

<!-- /generated:commands -->

```bash
bun run dev        # vite --port 43232
bun run typecheck
bun run build      # tsc --noEmit && vite build
```

dev 访问 `http://music.dev.lernu.cc:43232`。

## 维护

| 你改了             | 必须同步                                             |
| ------------------ | ---------------------------------------------------- |
| 路由 / 页面        | 本文件「目录」                                       |
| API 调用或数据形状 | 本文件「约束」+ `apps/server/AGENTS.md`「Host 分流」 |
| i18n key           | `src/locales/en-US.json` + `src/locales/zh-CN.json`  |
