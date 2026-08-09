"use client";

/**
 * useRoomSync —— 驱动 presence/聊天/心跳/打卡的实时循环。
 *
 * 每 SYNC_INTERVAL_MS（~3s）轮询 syncRoom。该循环：
 *   - 经 getState() 从 store 读 `lastMessageId`（无闭包过期），
 *   - roomDissolved 时：标记 store、toast、重定向到大厅，
 *   - 成功时：应用负载（presence + 新消息 + checkInDue），
 *   - 失败时：标记 syncError 使 UI 显示离线条。
 *
 * tab 隐藏时暂停（visibilitychange），避免在后台客户端上烧 QPS，并在回到前台时
 * 以一次即时 sync 恢复。所有计时器/监听器在卸载时拆除。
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
        // 网络/传输失败 —— 标记离线，保持循环存活。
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
    // 依赖刻意减到 [roomId, router]：`store` 在 provider 生命周期内稳定
    //（provider 里的 useState），`t` 在挂载时捕获（locale 变化会重载页面）。重新
    // 加它们会每次渲染重启循环；两者在此 effect 内读取都是安全的。
  }, [roomId, router]);
}
