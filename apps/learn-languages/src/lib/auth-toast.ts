import { toast } from "sonner";
import { isUnauthorizedMessage } from "./auth-error";
import { loginRedirectUrl } from "./auth-redirect";

/**
 * Show a login-required toast with a "Login" action button.
 * Designed for use outside React components (e.g., Zustand stores)
 * where hooks aren't available.
 *
 * For React components, prefer useAuthToast() from "@/hooks/useAuthToast".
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
 * Handle a server action result message. If it's an auth error,
 * shows the login toast. Otherwise shows the raw message or fallback.
 * Designed for use in Zustand stores and other non-React contexts.
 */
export function handleResultMessage(message: string | undefined, fallback?: string): void {
  if (isUnauthorizedMessage(message)) {
    showLoginRequiredToast();
    return;
  }
  toast.error(message || fallback);
}
