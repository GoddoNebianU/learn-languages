# @lernu/i18n

零业务的多语言包：locale 常量、cookie 读写、极简翻译 provider。仅 `en-US` / `zh-CN`，不依赖 i18next。

## 导出

| 入口                  | 内容                                                                            |
| --------------------- | ------------------------------------------------------------------------------- |
| `@lernu/i18n/locales` | `SUPPORTED_LOCALES`、`DEFAULT_LOCALE`、`Locale`、`normalizeLocale`              |
| `@lernu/i18n/cookie`  | `LOCALE_COOKIE`、`readLocaleCookie`、`writeLocaleCookie`、`detectBrowserLocale` |
| `@lernu/i18n/react`   | `createI18n`、`I18nProvider`、`useTranslation`、`MessageCatalog`                |

## 契约

- 消息目录是嵌套 JSON；`t("namespace.key", { value })` 按点路径查找，`{{value}}` 插值。
- 缺失 key 回退到 `en-US`，再回退 key 本身。
- `useTranslation()` 返回 `{ t, i18n }`；`i18n.language` / `i18n.resolvedLanguage` 为当前 locale，`i18n.changeLanguage` 写 cookie 并 reload。
- provider 的 prop 名为 `i18n`：`<I18nProvider i18n={i18n}>`。
- 禁止 import 路由 / auth / 设计系统。
