import { toast } from "sonner";
import { isUnauthorizedMessage } from "./auth-error";
import { loginRedirectUrl } from "./auth-redirect";

/**
 * 显示一个「需要登录」的 toast，带「登录」操作按钮。
 * 专为 React 组件之外（如 Zustand store）无法使用 hook 的场景设计。
 *
 * React 组件请优先用 "@/hooks/useAuthToast" 中的 useAuthToast()。
 */
export function showLoginRequiredToast(): void {
  const loginUrl = loginRedirectUrl(window.location.pathname);
  toast.error("Please log in first", {
    action: {
      label: "Login",
      onClick: () => {
        window.location.href = loginUrl;
      },
    },
  });
}

/**
 * 处理 server action 结果消息。若是认证错误，显示登录 toast；否则显示原始消息或
 * 兜底消息。专为 Zustand store 等 React 之外的场景设计。
 */
export function handleResultMessage(message: string | undefined, fallback?: string): void {
  if (isUnauthorizedMessage(message)) {
    showLoginRequiredToast();
    return;
  }
  toast.error(message || fallback);
}
