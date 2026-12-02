import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * 同源 better-auth 客户端。默认使用当前页面 origin；
 * `VITE_BETTER_AUTH_URL` 仅用于把客户端指向另一个部署（例如 staging）。
 */
export const authClient = createAuthClient({
  ...(import.meta.env.VITE_BETTER_AUTH_URL
    ? { baseURL: import.meta.env.VITE_BETTER_AUTH_URL }
    : {}),
  plugins: [usernameClient()],
});
