import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// 认证宿主始终是 lernu.cc（根域）。BETTER_AUTH_URL 在
// 此处设置，并指向同一个 Next.js 应用的 /api/auth 路由。子域
// 消费者（lang.lernu.cc、room.lernu.cc）与同一个宿主通信；它们
// 不会各自起一个指向别处的 auth-client。
export const authClient = createAuthClient({
  baseURL: process.env.BETTER_AUTH_URL || "",
  plugins: [usernameClient()],
});
