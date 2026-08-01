"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Crown, Lock, Users } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Badge } from "@goddonebianu/design-system/badge";
import { Heading } from "@goddonebianu/design-system/heading";
import type { ActionRoomSummary } from "@/modules/room/room-action-dto";

interface RoomCardProps {
  room: ActionRoomSummary;
  /** Called when a password-protected room is clicked; opens the password gate. */
  onJoinPassword: (room: ActionRoomSummary) => void;
}

/**
 * One active room. An open room is a real anchor (Link) so it is crawlable and
 * middle-clickable; a password room is a clickable Card whose click opens the
 * password gate (the room page itself requires membership, so the join must
 * happen first). Both share the same card hover treatment (card/shadow aesthetic
 * mirrored from the learn-everything portal).
 *
 * Owner is shown as an indicator badge only — ActionRoomSummary carries an
 * opaque ownerId, not a display name (resolving names would touch the room
 * module, out of scope here).
 */
export function RoomCard({ room, onJoinPassword }: RoomCardProps) {
  const t = useTranslations("lobby");

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <Heading level="h3" className="break-words">
          {room.name}
        </Heading>
        {room.hasPassword ? (
          <Lock
            className="mt-1 h-4 w-4 shrink-0 text-muted-foreground"
            aria-label={t("passwordProtected")}
          />
        ) : null}
      </div>
      {room.description ? (
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{room.description}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant="success" size="sm">
          <Users className="mr-1 h-3 w-3" />
          {t("onlineCount", { count: room.onlineCount })}
        </Badge>
        <Badge variant="neutral" size="sm">
          <Crown className="mr-1 h-3 w-3" />
          {t("ownerLabel")}
        </Badge>
      </div>
    </>
  );

  if (room.hasPassword) {
    return (
      <Card
        variant="default"
        padding="lg"
        clickable
        onClick={() => onJoinPassword(room)}
        className="h-full"
      >
        {body}
      </Card>
    );
  }

  return (
    <Link
      href={`/rooms/${room.id}`}
      className="block h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
    >
      <Card
        variant="default"
        padding="lg"
        className="h-full hover:-translate-y-0.5 hover:shadow-primary"
      >
        {body}
      </Card>
    </Link>
  );
}
