# @lernu/config

共享构建与类型配置，无运行时代码。

## 导出

| 入口                               | 内容                                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@lernu/config/tsconfig.base.json` | 严格 TS 基线：ES2023、Bundler resolution、`bun` types、`noUncheckedIndexedAccess`、`verbatimModuleSyntax` |

## 契约

- 各 app 的 `tsconfig.json` 继承本文件，再补 `paths` / `include`。
- 禁止在此包放任何 `.ts` 运行时代码或依赖。
