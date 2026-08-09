"use client";

/**
 * 房间会话的组件作用域 Zustand store。
 *
 * store 在每次 RoomClient 挂载时创建（不是模块级单例），用 vanilla `createStore`
 * + React Context 模式，使在房间间导航永不渗入过期 presence/message：每个
 * /rooms/[id] 页挂载一个带新 store 的新 provider。`useRoomSync` 在其 interval
 * 内经 vanilla API 的 `getState()` 读 `lastMessageId`（无闭包过期），面板经
 * `useRoomStore(selector)` 订阅。
 */

import { createContext, useContext, useState, type ReactNode } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import type {
  CheckInDue,
  RepoChatMessageSummary,
  RepoPresenceUser,
} from "@/modules/sync/sync-repository-dto";

export type RoomTab = "chat" | "stats" | "settings";

export interface RoomState {
  /** 当前在线的成员（每次 sync 刷新）。 */
  presence: RepoPresenceUser[];
  /** 聊天消息，最旧在前。 */
  messages: RepoChatMessageSummary[];
  /** 我们有的最新消息 id —— sync 游标（null = 最新 50 条）。 */
  lastMessageId: string | null;
  activeTab: RoomTab;
  /** 调用者下一个到期的打卡 slot（T23 渲染对话框）。 */
  checkInDue: CheckInDue | null;
  /** sync 返回 roomDissolved 时设置 —— 客户端停止 + 退出。 */
  roomDissolved: boolean;
  /** 上次成功 sync 的权威服务端墙上时钟。 */
  serverTime: Date | null;
  /** 上次 sync 失败（网络/server）时为 true —— 驱动离线条。 */
  syncError: boolean;
  setTab: (tab: RoomTab) => void;
  /** 合并一次成功的 sync 负载：替换 presence、追加新消息、推进游标、刷新
   * checkInDue/serverTime、清除 syncError。 */
  applySync: (payload: {
    presence: RepoPresenceUser[];
    messages: RepoChatMessageSummary[];
    checkInDue: CheckInDue | null;
    serverTime: Date | null;
  }) => void;
  /** 乐观追加我们刚发的消息（即时本地回显）。 */
  appendMessage: (message: RepoChatMessageSummary) => void;
  setRoomDissolved: () => void;
  setSyncError: (error: boolean) => void;
  /** 成功提交后清除 checkInDue（T23），使对话框即时关闭，而非等下一次 sync 返回
   * null。 */
  clearCheckInDue: () => void;
}

function createRoomStore() {
  return createStore<RoomState>((set) => ({
    presence: [],
    messages: [],
    lastMessageId: null,
    activeTab: "chat",
    checkInDue: null,
    roomDissolved: false,
    serverTime: null,
    syncError: false,
    setTab: (tab) => set({ activeTab: tab }),
    applySync: ({ presence, messages, checkInDue, serverTime }) =>
      set((state) => {
        if (messages.length === 0) {
          return {
            presence,
            checkInDue,
            serverTime,
            syncError: false,
          };
        }
        const combined = [...state.messages, ...messages];
        return {
          presence,
          messages: combined,
          lastMessageId: combined[combined.length - 1].id,
          checkInDue,
          serverTime,
          syncError: false,
        };
      }),
    appendMessage: (message) =>
      set((state) => ({
        messages: [...state.messages, message],
        lastMessageId: message.id,
      })),
    setRoomDissolved: () => set({ roomDissolved: true }),
    setSyncError: (error) => set({ syncError: error }),
    clearCheckInDue: () => set({ checkInDue: null }),
  }));
}

const RoomStoreContext = createContext<StoreApi<RoomState> | null>(null);

export function RoomStoreProvider({ children }: { children: ReactNode }) {
  // useState（不是 useRef），使 store 只创建一次而无 render 期间读 ref
  //（react-hooks/refs）；值在重渲染间保持稳定。
  const [store] = useState(createRoomStore);
  return <RoomStoreContext.Provider value={store}>{children}</RoomStoreContext.Provider>;
}

function useRoomStoreApi(): StoreApi<RoomState> {
  const store = useContext(RoomStoreContext);
  if (!store) {
    throw new Error("useRoomStore must be used inside <RoomStoreProvider>");
  }
  return store;
}

export function useRoomStore<T>(selector: (state: RoomState) => T): T {
  return useStore(useRoomStoreApi(), selector);
}

/** 直接访问 vanilla API，供 sync 循环的 getState()/setState() 使用。 */
export function useRoomStoreApiPublic(): StoreApi<RoomState> {
  return useRoomStoreApi();
}
