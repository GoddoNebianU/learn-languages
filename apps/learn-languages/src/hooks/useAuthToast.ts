"use client";

import { useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";

/**
 * Hook that provides auth-aware error handling for server action results.
 * When a result indicates the user isn't logged in, shows a friendly
 * toast with a "Login" button that redirects to /login?redirect=...
 */
export function useAuthToast() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("common");

  const loginUrl = `/login?redirect=${encodeURIComponent(pathname)}`;

  const showLoginToast = useCallback(() => {
    toast.error(t("pleaseLogin"), {
      action: {
        label: t("login"),
        onClick: () => router.push(loginUrl),
      },
    });
  }, [t, router, loginUrl]);

  /**
   * Handle a server action result's message.
   * If it's an auth error, shows the login toast and returns true.
   * Otherwise shows a generic error toast and returns false.
   */
  const handleResultMessage = useCallback(
    (message: string | undefined, fallback: string): boolean => {
      if (isUnauthorizedMessage(message)) {
        showLoginToast();
        return true;
      }
      toast.error(message || fallback);
      return false;
    },
    [showLoginToast],
  );

  /**
   * Handle a caught error. Shows login toast for auth errors,
   * fallback message for everything else.
   */
  const handleError = useCallback(
    (error: unknown, fallback: string): void => {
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
    },
    [showLoginToast],
  );

  return { showLoginToast, handleResultMessage, handleError, loginUrl };
}
