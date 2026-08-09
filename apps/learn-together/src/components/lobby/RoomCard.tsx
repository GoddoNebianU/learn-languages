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
  /** 点击受密码保护的房间时调用；打开密码门。 */
  onJoinPassword: (room: ActionRoomSummary) => void;
}

/**
 * 一个活跃房间。开放房间是真正的锚（Link），使其可爬、可中键点；密码房间是
 * 可点击的 Card，其点击打开密码门（房间页本身要求成员关系，所以加入必须先发生）。
 * 两者共享同样的卡片 hover 处理（card/shadow 美学镜像自 learn-everything 门户）。
 *
 * 房主仅作为指示 badge 显示 —— ActionRoomSummary 带的是不透明的 ownerId，不是
 * 显示名（解析名字会碰到 room 模块，超出此处范围）。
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
