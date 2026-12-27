import { toast } from "sonner";

import { classifyAuthFailure } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/config";
import { t } from "@/lib/i18n";

export function showLoginToast(): void {
  const loginUrl = loginRedirectUrl(window.location.pathname + window.location.search);
  toast.error(t("common.pleaseLogin"), {
    action: {
      label: t("common.login"),
      onClick: () => {
        window.location.href = loginUrl;
      },
    },
  });
}

export function handleResultMessage(
  message: string | undefined,
  fallback?: string,
  code?: string
): void {
  switch (classifyAuthFailure({ message, code })) {
    case "login":
      showLoginToast();
      return;
    case "rate-limited":
      toast.error(t("common.errors.rateLimit"));
      return;
    case "generic":
      toast.error(message || fallback);
  }
}

export function handleError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : undefined;
  const code = error instanceof Error && "code" in error ? error.code : undefined;
  if (classifyAuthFailure({ message, code }) === "generic") toast.error(fallback);
  else handleResultMessage(message, fallback, typeof code === "string" ? code : undefined);
}
