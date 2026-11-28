/**
 * The single i18n instance for the SPA.
 *
 * Lives in a module (not `providers.tsx`) so non-React code — Zustand stores,
 * imperative toasts — can translate with the same instance the React tree uses.
 */
import { detectBrowserLocale } from "@lernu/i18n/cookie";
import { createI18n, mergeCatalogs } from "@lernu/i18n/react";
import { SHARED_MESSAGES } from "@lernu/i18n/shared-messages";

import { messages } from "@/lib/messages";

export const i18n = createI18n(detectBrowserLocale(), mergeCatalogs(SHARED_MESSAGES, messages));
