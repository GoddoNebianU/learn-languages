import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // 指向 SSO 宿主（lernu.cc），而非本消费者自己的 origin。消费者不提供
  // /api/auth/[...all]——只有宿主提供。此前的 BETTER_AUTH_URL 指向 lang.lernu.cc
  // （消费者 origin），那里没有 auth 路由，导致每次 useSession()/signOut() 客户端
  // 调用都静默 404。跨子域 fetch 能成功，是因为 cookie 作用域为父域 .lernu.cc
  // （同站），且宿主的 trustedOrigins 允许 lang.lernu.cc（CORS）。
  baseURL: process.env.NEXT_PUBLIC_LERNU_ORIGIN || "",
  plugins: [usernameClient()],
});
