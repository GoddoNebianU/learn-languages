import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { getActiveRooms } from "@/modules/room/room-action";
import { LobbyClient } from "@/components/lobby/LobbyClient";

/**
 * Lobby — the app home (`/`). Lists active (live, ≥1 online) study rooms.
 *
 * Route guard: an unauthenticated visitor is redirected to the lernu.cc host
 * login with `?redirect=<absolute together URL>` so they come back here after
 * signing in (see src/lib/auth-redirect.ts). getActiveRooms is `@public` (no
 * in-function auth) because the guard above already ensured login; it returns
 * only non-sensitive summary data. On any failure the lobby degrades to an
 * empty list rather than 500ing.
 */
export default async function LobbyPage() {
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect(loginRedirectUrl("/"));
  }

  const result = await getActiveRooms();
  const rooms = result.success ? (result.rooms ?? []) : [];

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-background-secondary">
      <LobbyClient rooms={rooms} />
    </main>
  );
}
