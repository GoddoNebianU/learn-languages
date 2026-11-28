import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Consumer-side better-auth client.
 *
 * Auth routes live on the `lernu.cc` host (cross-subdomain SSO); the lang app
 * never mounts `/api/auth/*`. `VITE_BETTER_AUTH_URL` can point this at a dev
 * host, otherwise production `https://lernu.cc` is used.
 */
export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_BETTER_AUTH_URL ?? "https://lernu.cc",
  plugins: [usernameClient()],
});
