import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { getActiveRooms } from "@/modules/room/room-action";
import { LobbyClient } from "@/components/lobby/LobbyClient";

/**
 * 大厅 —— app 首页（`/`）。列出活跃（存活、≥1 在线）的学习房间。
 *
 * 路由守卫：未登录访客被重定向到 lernu.cc 宿主登录，带
 * `?redirect=<绝对 together URL>`，使其登录后回到这里（见
 * src/lib/auth-redirect.ts）。getActiveRooms 是 `@public`（函数内无 auth），
 * 因为上面的守卫已确保登录；它只返回非敏感摘要数据。任何失败时大厅降级为空列表
 * 而非 500。
 */
export default async function LobbyPage() {
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect(loginRedirectUrl("/"));
  }

  const result = await getActiveRooms();
  const rooms = result.success ? (result.rooms ?? []) : [];

  return <LobbyClient rooms={rooms} />;
}
