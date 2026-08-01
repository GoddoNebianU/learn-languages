"use client";

import { LanguageSwitcher } from "@lernu/shared-business/language-switcher";

/**
 * Thin wrapper so the existing `import { LanguageSettings } from "./LanguageSettings"`
 * sites in this app keep working unchanged. All real logic lives in the shared
 * `LanguageSwitcher` (url-segment variant — learn-sciences uses URL [locale]
 * segment routing because of static export constraints).
 */
export function LanguageSettings() {
  return <LanguageSwitcher variant="url-segment" />;
}
