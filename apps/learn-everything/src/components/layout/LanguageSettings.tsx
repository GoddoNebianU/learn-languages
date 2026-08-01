"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * Thin wrapper so the existing `import { LanguageSettings } from "./LanguageSettings"`
 * sites in this app keep working unchanged. All real logic lives in the shared
 * `LanguageSwitcher` (cookie variant — learn-everything is cookie-based).
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="cookie" />;
}
