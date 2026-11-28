# @lernu/i18n

零业务的多语言包：locale 常量、cookie 读写、极简翻译 provider。仅 `en-US` / `zh-CN`，不依赖 i18next。

## 导出

| 入口                          | 内容                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `@lernu/i18n/locales`         | `SUPPORTED_LOCALES`、`DEFAULT_LOCALE`、`LOCALE_LABELS`、`Locale`、`isLocale`、`normalizeLocale` |
| `@lernu/i18n/cookie`          | `LOCALE_COOKIE`、`readLocaleCookie`、`writeLocaleCookie`、`detectBrowserLocale`                 |
| `@lernu/i18n/react`           | `createI18n`、`I18nProvider`、`useTranslation`、`MessageCatalog`、`mergeCatalogs`               |
| `@lernu/i18n/shared-messages` | `SHARED_MESSAGES`（`shared` 命名空间：Errors / LanguageSwitcher / MobileMenu）                  |

## 契约

- 消息目录是嵌套 JSON；`t("namespace.key", { value })` 按点路径查找，`{{value}}` 插值。
- 缺失 key 回退到 `en-US`，再回退 key 本身。
- `useTranslation()` 返回 `{ t, i18n }`；`i18n.language` / `i18n.resolvedLanguage` 为当前 locale，`i18n.changeLanguage` 写 cookie 并 reload。
- provider 的 prop 名为 `i18n`：`<I18nProvider i18n={i18n}>`。
- `LOCALE_LABELS` 是 `Record<Locale, string>` 的母语名称（`English` / `简体中文`），供 LanguageSwitcher 使用。
- `SHARED_MESSAGES` 与原 web-lang / web-music 的 `shared` 命名空间逐字一致，顶层仍包在 `shared` key 下。
- `mergeCatalogs(base, override)` 按 locale 深合并嵌套对象，`override` 胜出、缺失 key 保留 `base`；典型用法 `mergeCatalogs(SHARED_MESSAGES, messages)`，app 仍可覆盖 `shared.*`。
- 质量门：`bun run typecheck`（`tsc --noEmit`，tsconfig 继承 `packages/config/tsconfig.base.json`）。
- 禁止 import 路由 / auth / 设计系统。
