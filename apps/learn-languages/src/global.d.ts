import en from "../messages/en-US.json";
import type { SharedMessages } from "@lernu/shared-business/messages";

/**
 * 增强 next-intl 的类型系统，使 useTranslations("shared.X") 类型安全。
 *
 * 运行时，i18n/request.ts 把 app messages 与 shared-business messages 在 `shared`
 * 键下合并：`{ ...appMessages, shared: getSharedMessages(locale) }`。此声明镜像
 * 该结构：app 自己的 messages，但 `shared` 键替换为完整的 SharedMessages 类型
 * （含 LanguageSwitcher、MobileMenu、Errors 及未来任何共享命名空间）。
 */
type AppMessages = Omit<typeof en, "shared">;

declare module "next-intl" {
  interface AppConfig {
    Messages: AppMessages & { shared: SharedMessages };
  }
}
