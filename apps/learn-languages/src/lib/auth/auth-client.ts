import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // Point at the SSO HOST (lernu.cc), not this consumer's own origin.
  // Consumers don't serve /api/auth/[...all] — only the host does. The
  // previous BETTER_AUTH_URL pointed at lang.lernu.cc (consumer origin)
  // which has no auth route, causing every useSession()/signOut() client
  // call to 404 silently. Cross-subdomain fetch works because cookies are
  // scoped to the parent .lernu.cc domain (same-site) and the host's
  // trustedOrigins allows lang.lernu.cc (CORS).
  baseURL: process.env.NEXT_PUBLIC_LERNU_ORIGIN || "",
  plugins: [usernameClient()],
});
