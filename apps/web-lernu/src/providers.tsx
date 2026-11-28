import { useEffect, type ReactNode } from "react";
import { I18nProvider, createI18n, mergeCatalogs } from "@lernu/i18n/react";
import { Toaster } from "sonner";

import { detectBrowserLocale } from "@lernu/i18n/cookie";
import { SHARED_MESSAGES } from "@lernu/i18n/shared-messages";

import { messages } from "@/lib/messages";

const i18n = createI18n(
  detectBrowserLocale(),
  mergeCatalogs(SHARED_MESSAGES, messages),
);

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, []);

  return (
    <I18nProvider i18n={i18n}>
      {children}
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{ style: { fontFamily: "inherit" } }}
      />
    </I18nProvider>
  );
}
