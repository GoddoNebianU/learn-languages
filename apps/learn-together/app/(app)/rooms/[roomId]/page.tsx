import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { joinRoom } from "@/modules/room/room-action";
import { getRoomView, getRoomStats } from "@/modules/room-view/room-view-action";
import { RoomClient } from "@/components/room/RoomClient";

/**
 * 房间页 —— 核心交互面（聊天 / 统计 / 设置）。
 *
 * 路由守卫：未登录访客被重定向到 lernu.cc 宿主登录，带
 * `?redirect=<绝对房间 URL>`（跨子域 SSO 回跳）。
 *
 * 成员关系：大厅把开放房间直接链到这里而无加入步骤，所以房间页自己确保成员关系
 * —— 开放房间被（幂等）加入，调用者不是成员的密码房间被弹回大厅（它们必须经密码
 * 门进入）。缺失或已解散的房间重定向到 "/"。
 *
 * 页面把房间元信息 + 初始统计快照传给 RoomClient，后者跑 ~3s sync 循环以获得
 * 实时 presence/聊天。
 */
export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect(loginRedirectUrl(`/rooms/${roomId}`));
  }

  const viewResult = await getRoomView({ roomId, userId });
  const view = viewResult.success ? viewResult.view : undefined;
  // 缺失或已解散 → 大厅。（已解散的房间是没了，不值得 404。）
  if (!view) {
    redirect("/");
  }

  if (!view.isMember) {
    if (view.hasPassword) {
      // 非成员直接访问受保护房间 URL → 必须走门。
      redirect("/");
    }
    // 开放房间：确保成员关系（幂等 —— repoEnsureOpenMembership）。
    const joined = await joinRoom({ roomId });
    if (!joined.success) {
      redirect("/");
    }
  }

  const statsResult = await getRoomStats({ roomId });
  const stats =
    statsResult.success && statsResult.stats
      ? statsResult.stats
      : { checkIns: [], totalCheckIns: 0 };

  return <RoomClient room={view} currentUserId={userId} stats={stats} />;
}
