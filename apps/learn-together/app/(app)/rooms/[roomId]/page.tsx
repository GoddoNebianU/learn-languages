import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { joinRoom } from "@/modules/room/room-action";
import { getRoomView, getRoomStats } from "@/modules/room-view/room-view-action";
import { RoomClient } from "@/components/room/RoomClient";

/**
 * Room page — the core interaction surface (chat / statistics / settings).
 *
 * Route guard: an unauthenticated visitor is redirected to the lernu.cc host
 * login with `?redirect=<absolute room URL>` (cross-subdomain SSO return).
 *
 * Membership: the lobby links OPEN rooms straight here without a join step, so
 * the page ensures membership itself — an open room is joined (idempotently),
 * a password room whose caller isn't a member is bounced to the lobby (they
 * must use the password gate). A missing or dissolved room redirects to "/".
 *
 * The page passes room metadata + an initial stats snapshot to RoomClient,
 * which runs the ~3s sync loop for realtime presence/chat.
 */
export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect(loginRedirectUrl(`/rooms/${roomId}`));
  }

  const viewResult = await getRoomView({ roomId, userId });
  const view = viewResult.success ? viewResult.view : undefined;
  // Missing or dissolved → lobby. (A dissolved room is gone, not 404-worthy.)
  if (!view) {
    redirect("/");
  }

  if (!view.isMember) {
    if (view.hasPassword) {
      // Non-member hitting a protected room URL directly → must use the gate.
      redirect("/");
    }
    // Open room: ensure membership (idempotent — repoEnsureOpenMembership).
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
