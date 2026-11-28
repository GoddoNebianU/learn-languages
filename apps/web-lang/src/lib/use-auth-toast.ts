import { useLocation } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { isRateLimitCode, isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/config";

/**
 * Auth-aware toast handling for action results. A rejected session shows a
 * login toast that
 * sends the user to the host login page with the current path as redirect.
 */
export function useAuthToast() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const loginUrl = loginRedirectUrl(pathname);

  const showLoginToast = () => {
    toast.error(t("common.pleaseLogin"), {
      action: {
        label: t("common.login"),
        onClick: () => {
          window.location.href = loginUrl;
        },
      },
    });
  };

  const showRateLimitToast = () => {
    toast.error(t("common.errors.rateLimit"));
  };

  const handleResultMessage = (
    message: string | undefined,
    fallback?: string,
    code?: string
  ): boolean => {
    if (isUnauthorizedMessage(message)) {
      showLoginToast();
      return true;
    }
    if (isRateLimitCode(code)) {
      showRateLimitToast();
      return true;
    }
    toast.error(message || fallback);
    return false;
  };

  const handleError = (error: unknown, fallback: string): void => {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as Record<string, unknown>).message)
          : null;
    if (message && isUnauthorizedMessage(message)) {
      showLoginToast();
      return;
    }
    if (error instanceof Error && "code" in error && isRateLimitCode(error.code)) {
      showRateLimitToast();
      return;
    }
    toast.error(fallback);
  };

  return { showLoginToast, handleResultMessage, handleError, loginUrl };
}
