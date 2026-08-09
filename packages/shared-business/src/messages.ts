/* ==========================================================================
 * messages.ts — `@lernu/shared-business` 的共享命名空间加载器
 *
 * 供各消费 app 的 getRequestConfig 使用，将 `shared` 命名空间合并进各自的
 * messages。共享组件（`LanguageSwitcher`、`AuthFormShell`）经
 * `useTranslations("shared.<Component>")` 读取字符串。
 *
 * Oracle 修复（Wave 4 todo 19）：对所有 8 个 locale JSON 使用静态导入，
 * 而非计算路径 `import(\`../messages/${locale}.json\`)`。Next.js 的文件追踪器
 * 无法静态分析计算路径的动态导入，因此这些 JSON 文件会从 Docker standalone
 * 产物中缺失（在 node_modules 完整的 dev 环境下正常，在生产中静默失败）。
 * 下方的静态形式会被打包器收集为固定的依赖图。
 * ========================================================================== */
import enUS from "../messages/en-US.json";
import zhCN from "../messages/zh-CN.json";
import ugCN from "../messages/ug-CN.json";
import eo from "../messages/eo.json";
import frFR from "../messages/fr-FR.json";
import esES from "../messages/es-ES.json";
import itIT from "../messages/it-IT.json";
import deDE from "../messages/de-DE.json";

/** locale 代码联合类型保持为开放的 `string`，这样有自己 locale 收窄逻辑的
 * 消费 app 就不必经过我们的类型做强制转换。 */
export const SHARED_LOCALES = [
  "en-US",
  "zh-CN",
  "ug-CN",
  "eo",
  "fr-FR",
  "es-ES",
  "it-IT",
  "de-DE",
] as const;

/** 共享 messages 被消费 app 的 getRequestConfig 合并到其下的命名空间 key。
 * 组件经 `useTranslations("shared.X")` 读取。 */
export const SHARED_NAMESPACE = "shared" as const;

/** 源自 en-US 真源的 TypeScript 类型形状。消费 app 可
 * `import type { SharedMessages }` 进行类型安全的合并。 */
export type SharedMessages = typeof enUS;

const messages: Record<string, SharedMessages> = {
  "en-US": enUS,
  "zh-CN": zhCN,
  "ug-CN": ugCN,
  eo,
  "fr-FR": frFR,
  "es-ES": esES,
  "it-IT": itIT,
  "de-DE": deDE,
};

/**
 * 返回给定 locale 的共享命名空间 message bundle，对任何无法识别的 locale
 * 回退到 en-US（防御性处理——getRequestConfig 通常在调用前已收窄）。
 *
 * 返回的是内层对象（要赋给 app messages 中 `shared` key 的值），而非外层
 * 包装。
 */
export async function getSharedMessages(
  locale: string,
): Promise<SharedMessages> {
  return messages[locale] ?? messages["en-US"];
}
