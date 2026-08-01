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
 * Interactive lobby: client-side search filter over the server-loaded active
 * rooms, a create-room dialog, and a password gate for protected rooms. Open
 * rooms link straight to their room page; password rooms open the gate, join
 * via the joinRoom action, then navigate. React Compiler is on, so no manual
 * memoization of the filtered list.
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
