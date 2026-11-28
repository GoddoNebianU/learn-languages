import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Same-origin auth client.
 *
 * In dev Vite proxies `/api` to the Hono gateway; in production the gateway
 * serves lernu.cc directly. An explicit VITE_BETTER_AUTH_URL can point the
 * client at a different origin (e.g. a staging gateway).
 */
export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_BETTER_AUTH_URL ?? "",
  plugins: [usernameClient()],
});
