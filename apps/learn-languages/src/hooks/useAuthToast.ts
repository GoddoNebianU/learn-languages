"use client";

import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { isUnauthorizedMessage } from "@/lib/auth-error";
import { loginRedirectUrl } from "@/lib/auth-redirect";

const RATE_LIMITED_CODE = "RATE_LIMITED";

function isRateLimitCode(code: unknown): boolean {
  return code === RATE_LIMITED_CODE;
}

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

  const showRateLimitToast = () => {
    toast.error(t("errors.rateLimit"));
  };

  /**
   * 处理 server action 结果的消息。若是认证错误，显示登录 toast；若是限流
   * （code === "RATE_LIMITED"，由 withActionErrorHandling 从 AIGatewayError
   * 透传），显示本地化限流提示而非上游英文消息。返回 true 表示已专属处理。
   */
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

  /**
   * 处理捕获到的错误。认证错误显示登录 toast，限流错误显示本地化提示，
   * 其余显示兜底消息。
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
    if (error instanceof Error && "code" in error && isRateLimitCode(error.code)) {
      showRateLimitToast();
      return;
    }
    toast.error(fallback);
  };

  return { showLoginToast, handleResultMessage, handleError, loginUrl };
}
