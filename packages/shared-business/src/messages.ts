/* ==========================================================================
 * messages.ts — shared namespace loader for `@lernu/shared-business`
 *
 * Used by each consuming app's getRequestConfig to merge a `shared` namespace
 * into its own messages. The shared components (`LanguageSwitcher`,
 * `AuthFormShell`) read strings via `useTranslations("shared.<Component>")`.
 *
 * Oracle fix (Wave 4 todo 19): STATIC imports of all 8 locale JSONs, NOT a
 * computed-path `import(\`../messages/${locale}.json\`)`. Next.js's file
 * tracer cannot statically analyze computed-path dynamic imports, so the JSON
 * files would be MISSING from Docker standalone output (works in dev where
 * node_modules is fully present, fails silently in production). The static
 * form below is collected by the bundler as a fixed dependency graph.
 * ========================================================================== */
import enUS from "../messages/en-US.json";
import zhCN from "../messages/zh-CN.json";
import ugCN from "../messages/ug-CN.json";
import eo from "../messages/eo.json";
import frFR from "../messages/fr-FR.json";
import esES from "../messages/es-ES.json";
import itIT from "../messages/it-IT.json";
import deDE from "../messages/de-DE.json";

/** Locale code union kept open as `string` so consuming apps with their own
 * locale narrowing don't have to cast through our type. */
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

/** Namespace key under which shared messages are merged by the consuming
 * app's getRequestConfig. Components read via `useTranslations("shared.X")`. */
export const SHARED_NAMESPACE = "shared" as const;

/** TypeScript shape derived from the en-US source of truth. Consuming apps
 * can `import type { SharedMessages }` for type-safe merging. */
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
 * Returns the shared-namespace message bundle for the given locale, falling
 * back to en-US for any unrecognized locale (defensive — getRequestConfig
 * usually narrows before calling).
 *
 * Returns the INNER object (the value to assign to the `shared` key in the
 * app's messages), not the wrapper.
 */
export async function getSharedMessages(
  locale: string,
): Promise<SharedMessages> {
  return messages[locale] ?? messages["en-US"];
}
