"use client";

/**
 * RoomClient — the room page's interactive root.
 *
 * Owns the component-scoped Zustand store (via RoomStoreProvider) and the
 * realtime sync loop (useRoomSync). Renders the three tabs (Chat / Statistics
 * / Settings) plus presence + connection state. The sync loop lives here, not
 * in a tab, so it keeps running regardless of which tab is active.
 */

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, CircleAlert, MessageSquare, Settings, BarChart3, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@goddonebianu/design-system/tabs";
import { Badge } from "@goddonebianu/design-system/badge";
import { Card } from "@goddonebianu/design-system/card";
import type { RoomStats, RoomView } from "@/modules/room-view/room-view-dto";
import { RoomStoreProvider, useRoomStore } from "./room-store";
import { useRoomSync } from "./use-room-sync";
import { ChatPanel } from "./ChatPanel";
import { CheckInDialog } from "./CheckInDialog";
import { StatsPanel } from "./StatsPanel";
import { SettingsPanel } from "./SettingsPanel";

interface RoomClientProps {
  room: RoomView;
  currentUserId: string;
  stats: RoomStats;
}

export function RoomClient(props: RoomClientProps) {
  return (
    <RoomStoreProvider>
      <RoomInner {...props} />
    </RoomStoreProvider>
  );
}

function RoomInner({ room, currentUserId, stats }: RoomClientProps) {
  const t = useTranslations("room");
  // Drives the ~3s sync loop (presence/chat/check-in/dissolve). Must run at
  // this level so it continues regardless of the active tab.
  useRoomSync(room.id);

  const presence = useRoomStore((s) => s.presence);
  const activeTab = useRoomStore((s) => s.activeTab);
  const setTab = useRoomStore((s) => s.setTab);
  const roomDissolved = useRoomStore((s) => s.roomDissolved);
  const syncError = useRoomStore((s) => s.syncError);

  return (
    <main className="flex h-[calc(100vh-4rem)] flex-col bg-background-secondary">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-4">
        <header className="mb-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3 w-3" />
              {t("back")}
            </Link>
            <h1 className="truncate text-lg font-bold text-foreground">{room.name}</h1>
          </div>
          <Badge variant="success" size="md">
            <Users className="mr-1 h-3 w-3" />
            {t("onlineCount", { count: presence.length })}
          </Badge>
        </header>

        {syncError && !roomDissolved ? (
          <div className="mb-2 flex items-center gap-2 rounded-md bg-warning-50 px-3 py-1.5 text-sm text-warning-600">
            <CircleAlert className="h-4 w-4" />
            {t("syncOffline")}
          </div>
        ) : null}

        {roomDissolved ? (
          <Card variant="flat" padding="lg" className="m-auto text-center">
            <h2 className="text-base font-semibold text-foreground">{t("dissolved.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("dissolved.description")}</p>
          </Card>
        ) : (
          <>
            <Tabs
              value={activeTab}
              onValueChange={(v) => setTab(v as typeof activeTab)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <TabsList className="self-start">
                <TabsTrigger value="chat">
                  <MessageSquare className="mr-1.5 h-4 w-4" />
                  {t("tabs.chat")}
                </TabsTrigger>
                <TabsTrigger value="stats">
                  <BarChart3 className="mr-1.5 h-4 w-4" />
                  {t("tabs.stats")}
                </TabsTrigger>
                <TabsTrigger value="settings">
                  <Settings className="mr-1.5 h-4 w-4" />
                  {t("tabs.settings")}
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="chat"
                className="mt-2 flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <ChatPanel roomId={room.id} currentUserId={currentUserId} />
              </TabsContent>
              <TabsContent value="stats" className="mt-2 min-h-0 flex-1 overflow-y-auto">
                <StatsPanel stats={stats} />
              </TabsContent>
              <TabsContent value="settings" className="mt-2 min-h-0 flex-1 overflow-y-auto">
                <SettingsPanel room={room} isOwner={room.isOwner} />
              </TabsContent>
            </Tabs>
            <CheckInDialog roomId={room.id} />
          </>
        )}
      </div>
    </main>
  );
}
