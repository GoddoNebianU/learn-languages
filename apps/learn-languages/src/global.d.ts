import en from "../messages/en-US.json";
import type { SharedMessages } from "@lernu/shared-business/messages";

/**
 * Augment next-intl's type system so useTranslations("shared.X") is type-safe.
 *
 * At runtime, i18n/request.ts merges the app messages with the shared-business
 * messages under the `shared` key: `{ ...appMessages, shared: getSharedMessages(locale) }`.
 * This declaration mirrors that shape: the app's own messages with the `shared`
 * key replaced by the full SharedMessages type (which includes LanguageSwitcher,
 * MobileMenu, Errors, and any future shared namespaces).
 */
type AppMessages = Omit<typeof en, "shared">;

declare module "next-intl" {
  interface AppConfig {
    Messages: AppMessages & { shared: SharedMessages };
  }
}
