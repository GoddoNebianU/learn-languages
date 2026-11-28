import { useEffect, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider } from "@lernu/i18n/react";
import { Toaster } from "sonner";

import { ThemeProvider } from "@goddonebianu/design-system/theme-provider";

import { i18n } from "@/lib/i18n";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
      staleTime: 30_000,
    },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, []);

  return (
    <ThemeProvider>
      <I18nProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          {children}
          <Toaster position="top-center" />
        </QueryClientProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
