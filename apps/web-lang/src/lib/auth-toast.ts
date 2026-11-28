/**
 * Imperative auth-aware action-result handling for non-React code (Zustand
 * stores). React components should use `useAuthToast()` instead.
 *
 * Uses the shared i18n instance so toast copy stays localized, and performs a
 * full-page navigation to the host login page (cross-subdomain SSO).
 */
import { toast } from "sonner";

import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/config";
import { i18n } from "@/lib/i18n";

function showLoginRequiredToast(): void {
  const loginUrl = loginRedirectUrl(window.location.pathname + window.location.search);
  toast.error(i18n.t("common.pleaseLogin"), {
    action: {
      label: i18n.t("common.login"),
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
  if (isUnauthorizedMessage(message)) {
    showLoginRequiredToast();
    return;
  }
  if (code === "RATE_LIMITED") {
    toast.error(i18n.t("common.errors.rateLimit"));
    return;
  }
  toast.error(message || fallback);
}
