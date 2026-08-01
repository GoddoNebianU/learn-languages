"use client";

/**
 * Component-scoped Zustand store for a room session.
 *
 * The store is created per RoomClient mount (NOT a module-level singleton) via
 * the vanilla `createStore` + React Context pattern, so navigating between
 * rooms never bleeds stale presence/messages: each /rooms/[id] page mounts a
 * fresh provider with a fresh store. `useRoomSync` reads `lastMessageId`
 * through the vanilla API's `getState()` inside its interval (no stale
 * closure), and the panels subscribe via `useRoomStore(selector)`.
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
  /** Members currently online (refreshed each sync). */
  presence: RepoPresenceUser[];
  /** Chat messages, oldest-first. */
  messages: RepoChatMessageSummary[];
  /** Id of the newest message we have — the sync cursor (null = latest 50). */
  lastMessageId: string | null;
  activeTab: RoomTab;
  /** The next due check-in slot for the caller (T23 renders the dialog). */
  checkInDue: CheckInDue | null;
  /** Set when a sync returned roomDissolved — the client stops + exits. */
  roomDissolved: boolean;
  /** Authoritative server wall-clock from the last successful sync. */
  serverTime: Date | null;
  /** True when the last sync failed (network/server) — drives the offline bar. */
  syncError: boolean;
  setTab: (tab: RoomTab) => void;
  /** Merge a successful sync payload: replace presence, append new messages,
   * advance the cursor, refresh checkInDue/serverTime, clear syncError. */
  applySync: (payload: {
    presence: RepoPresenceUser[];
    messages: RepoChatMessageSummary[];
    checkInDue: CheckInDue | null;
    serverTime: Date | null;
  }) => void;
  /** Optimistically append a message we just sent (instant local echo). */
  appendMessage: (message: RepoChatMessageSummary) => void;
  setRoomDissolved: () => void;
  setSyncError: (error: boolean) => void;
  /** Clear checkInDue after a successful submit (T23) so the dialog closes
   * instantly rather than waiting for the next sync to return null. */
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
  // useState (not useRef) so the store is created once without reading a ref
  // during render (react-hooks/refs); the value stays stable across re-renders.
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

/** Direct access to the vanilla API for the sync loop's getState()/setState(). */
export function useRoomStoreApiPublic(): StoreApi<RoomState> {
  return useRoomStoreApi();
}
