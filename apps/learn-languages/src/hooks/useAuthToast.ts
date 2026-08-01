"use client";

import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/auth-redirect";

/**
 * Hook that provides auth-aware error handling for server action results.
 * When a result indicates the user isn't logged in, shows a friendly
 * toast with a "Login" button that redirects to the lernu.cc host login.
 */
export function useAuthToast() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("common");

  const loginUrl = loginRedirectUrl(pathname);

  const showLoginToast = () => {
    toast.error(t("pleaseLogin"), {
      action: {
        label: t("login"),
        onClick: () => router.push(loginUrl),
      },
    });
  };

  /**
   * Handle a server action result's message.
   * If it's an auth error, shows the login toast and returns true.
   * Otherwise shows a generic error toast and returns false.
   */
  const handleResultMessage = (message: string | undefined, fallback?: string): boolean => {
    if (isUnauthorizedMessage(message)) {
      showLoginToast();
      return true;
    }
    toast.error(message || fallback);
    return false;
  };

  /**
   * Handle a caught error. Shows login toast for auth errors,
   * fallback message for everything else.
   */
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
    toast.error(fallback);
  };

  return { showLoginToast, handleResultMessage, handleError, loginUrl };
}
