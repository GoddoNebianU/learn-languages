"use client";

/**
 * useRoomSync — the realtime loop that drives presence/chat/heartbeat/check-in.
 *
 * Polls syncRoom every SYNC_INTERVAL_MS (~3s). The loop:
 *   - reads `lastMessageId` from the store via getState() (no stale closure),
 *   - on roomDissolved: marks the store, toasts, redirects to the lobby,
 *   - on success: applies the payload (presence + new messages + checkInDue),
 *   - on failure: flags syncError so the UI shows the offline bar.
 *
 * Pauses while the tab is hidden (visibilitychange) to avoid burning QPS on a
 * backgrounded client, and resumes with an immediate sync on focus. All
 * timers/listeners are torn down on unmount.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { syncRoom } from "@/modules/sync/sync-action";
import { SYNC_INTERVAL_MS } from "@/config/app";
import { useRoomStoreApiPublic } from "./room-store";

export function useRoomSync(roomId: string) {
  const router = useRouter();
  const t = useTranslations("room");
  const store = useRoomStoreApiPublic();

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function tick() {
      const { lastMessageId } = store.getState();
      let result;
      try {
        result = await syncRoom({ roomId, lastMessageId });
      } catch {
        // Network/transport failure — flag offline, keep the loop alive.
        if (active) store.getState().setSyncError(true);
        return;
      }
      if (!active) return;

      if (result.roomDissolved) {
        stop();
        store.getState().setRoomDissolved();
        toast(t("dissolved.toast"));
        router.replace("/");
        return;
      }
      if (!result.success) {
        store.getState().setSyncError(true);
        return;
      }
      store.getState().applySync({
        presence: result.presence ?? [],
        messages: result.messages ?? [],
        checkInDue: result.checkInDue ?? null,
        serverTime: result.serverTime ?? null,
      });
    }

    function start() {
      if (timer) return;
      void tick();
      timer = setInterval(() => void tick(), SYNC_INTERVAL_MS);
    }
    function stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }
    function onVisibilityChange() {
      if (document.hidden) stop();
      else start();
    }

    start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
    // Deps intentionally reduced to [roomId, router]: `store` is stable for the
    // provider's lifetime (useState in the provider) and `t` is captured at mount
    // (a locale change reloads the page). Re-adding them would restart the loop
    // every render; both are safe to read inside the effect.
  }, [roomId, router]);
}
