"use client";

import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/auth-redirect";

/**
 * 为 server action 结果提供认证感知错误处理的 hook。当结果表示用户未登录时，显示
 * 一个友好的 toast，带「登录」按钮，跳转到 lernu.cc 宿主登录页。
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
   * 处理 server action 结果的消息。若是认证错误，显示登录 toast 并返回 true；
   * 否则显示通用错误 toast 并返回 false。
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
   * 处理捕获到的错误。认证错误显示登录 toast，其余显示兜底消息。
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
