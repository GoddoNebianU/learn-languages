"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, Users } from "lucide-react";
import { Container } from "@goddonebianu/design-system/container";
import { Heading } from "@goddonebianu/design-system/heading";
import { Input } from "@goddonebianu/design-system/input";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import type { ActionRoomSummary } from "@/modules/room/room-action-dto";
import { RoomCard } from "./RoomCard";
import { CreateRoomDialog } from "./CreateRoomDialog";
import { JoinPasswordDialog } from "./JoinPasswordDialog";

interface LobbyClientProps {
  rooms: ActionRoomSummary[];
}

/**
 * 交互式大厅：在服务端加载的活跃房间之上做客户端搜索过滤、一个建房对话框、
 * 以及受保护房间的密码门。开放房间直接链到其房间页；密码房间打开门、经
 * joinRoom action 加入后导航。React Compiler 已开启，所以无需手动对过滤列表
 * memoize。
 */
export function LobbyClient({ rooms }: LobbyClientProps) {
  const t = useTranslations("lobby");
  const [query, setQuery] = useState("");
  const [passwordRoom, setPasswordRoom] = useState<ActionRoomSummary | null>(null);

  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? rooms.filter(
        (r) =>
          r.name.toLowerCase().includes(trimmed) || r.description.toLowerCase().includes(trimmed)
      )
    : rooms;

  return (
    <Container size="4xl" padding="sm" className="py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <Heading level="h1" className="text-4xl">
            {t("title")}
          </Heading>
          <p className="text-base text-muted-foreground">{t("subtitle")}</p>
        </div>
        <CreateRoomDialog />
      </div>

      <div className="mt-8">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          leftIcon={<Search className="h-4 w-4" />}
          aria-label={t("searchPlaceholder")}
          type="search"
        />
      </div>

      <div className="mt-6">
        {rooms.length === 0 ? (
          <EmptyState
            icon={<Users className="h-8 w-8" />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Search className="h-8 w-8" />} title={t("noResults")} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((room) => (
              <RoomCard key={room.id} room={room} onJoinPassword={setPasswordRoom} />
            ))}
          </div>
        )}
      </div>

      <JoinPasswordDialog room={passwordRoom} onClose={() => setPasswordRoom(null)} />
    </Container>
  );
}
