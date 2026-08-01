"use client";

/**
 * Settings tab — read-only room info + schedule display + membership actions.
 *
 * Name/description/password are always read-only (room rename/repassword is
 * out of T22 scope). The schedule is DISPLAYED read-only because room-module
 * has no updateSchedule action yet (the task's "否则展示 schedule" fallback).
 * Owner sees "Close room" (dissolveRoom); non-owner sees "Leave room"
 * (leaveRoom) — the owner cannot leave without dissolving (room-service guard).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Crown, Lock, Unlock } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Separator } from "@goddonebianu/design-system/separator";
import { leaveRoom, dissolveRoom } from "@/modules/room/room-action";
import type { ScheduleSlot } from "@/modules/sync/sync-service-dto";

interface RoomInfo {
  id: string;
  name: string;
  description: string;
  hasPassword: boolean;
  ownerId: string | null;
  schedule: ScheduleSlot[];
}

interface SettingsPanelProps {
  room: RoomInfo;
  isOwner: boolean;
}

/** Minute-of-day (0..1440) → locale-aware HH:MM via a throwaway reference date. */
function minuteToLabel(locale: string, minute: number): string {
  const ref = new Date(2000, 0, 1, Math.floor(minute / 60), minute % 60);
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(ref);
}

export function SettingsPanel({ room, isOwner }: SettingsPanelProps) {
  const t = useTranslations("room");
  const locale = useLocale();
  const router = useRouter();
  const [acting, setActing] = useState(false);

  async function handleLeave() {
    setActing(true);
    try {
      const result = await leaveRoom({ roomId: room.id });
      if (result.success) {
        toast.success(t("settings.leaveSuccess"));
        router.replace("/");
      } else {
        toast.error(t("settings.leaveFailed"));
      }
    } catch {
      toast.error(t("settings.leaveFailed"));
    } finally {
      setActing(false);
    }
  }

  async function handleDissolve() {
    setActing(true);
    try {
      const result = await dissolveRoom({ roomId: room.id });
      if (result.success) {
        toast.success(t("settings.dissolveSuccess"));
        router.replace("/");
      } else {
        toast.error(t("settings.dissolveFailed"));
      }
    } catch {
      toast.error(t("settings.dissolveFailed"));
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <Card variant="flat" padding="md">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-sm font-medium text-muted-foreground">{t("settings.name")}</dt>
          <dd className="flex items-center gap-2 text-sm text-foreground">
            <span className="break-words">{room.name}</span>
            {isOwner ? (
              <Badge variant="warning" size="sm">
                <Crown className="mr-1 h-3 w-3" />
                {t("settings.ownerBadge")}
              </Badge>
            ) : null}
          </dd>

          <dt className="text-sm font-medium text-muted-foreground">{t("settings.description")}</dt>
          <dd className="text-sm break-words whitespace-pre-wrap text-foreground">
            {room.description.trim() ? room.description : t("settings.noDescription")}
          </dd>

          <dt className="text-sm font-medium text-muted-foreground">{t("settings.password")}</dt>
          <dd>
            <Badge variant={room.hasPassword ? "neutral" : "success"} size="sm">
              {room.hasPassword ? (
                <Lock className="mr-1 h-3 w-3" />
              ) : (
                <Unlock className="mr-1 h-3 w-3" />
              )}
              {room.hasPassword ? t("settings.passwordSet") : t("settings.passwordOpen")}
            </Badge>
          </dd>

          <dt className="text-sm font-medium text-muted-foreground">{t("settings.schedule")}</dt>
          <dd className="flex flex-col gap-1">
            {room.schedule.length === 0 ? (
              <span className="text-sm text-muted-foreground">{t("settings.scheduleEmpty")}</span>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {room.schedule.map((s, i) => (
                  <li key={`${s.startMin}-${s.endMin}-${i}`}>
                    <Badge variant="info" size="md">
                      {minuteToLabel(locale, s.startMin)} – {minuteToLabel(locale, s.endMin)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            <span className="text-xs text-muted-foreground">{t("settings.scheduleHint")}</span>
          </dd>
        </dl>
      </Card>

      <Separator />

      <Card variant="flat" padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">{t("settings.dangerZone")}</p>
          </div>
          {isOwner ? (
            <Button variant="destructive" loading={acting} onClick={handleDissolve}>
              {t("settings.dissolveRoom")}
            </Button>
          ) : (
            <Button variant="outline" loading={acting} onClick={handleLeave}>
              {t("settings.leaveRoom")}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
