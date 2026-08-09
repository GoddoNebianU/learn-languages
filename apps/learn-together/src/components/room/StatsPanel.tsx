"use client";

/**
 * 统计 tab —— 实时 presence + 服务端快照的打卡表格，带基础的每成员聚合（T22
 * 搭起框架；完整的 slot×user presence 矩阵的详细可视化留待后续）。
 *
 * "当前在线"是实时的（由 sync store 驱动）。打卡表格是页面加载时捕获的某时刻
 * 快照（RoomMembership + CheckIn 经 room-view 模块在服务端派生）；刷新页面获取新
 * 统计。每行 = 一个成员学过的一个 slot：slot 窗口、rating 0-5、可选 note。
 */

import { useLocale, useTranslations } from "next-intl";
import { BarChart3, Users } from "lucide-react";
import { Card } from "@goddonebianu/design-system/card";
import { Badge } from "@goddonebianu/design-system/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@goddonebianu/design-system/avatar";
import { Table, TBody, TD, TH, THead, TR } from "@goddonebianu/design-system/table";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import type { RoomStats } from "@/modules/room-view/room-view-dto";
import { useRoomStore } from "./room-store";

interface StatsPanelProps {
  stats: RoomStats;
}

interface MemberAggregate {
  key: string;
  name: string;
  image: string | null;
  count: number;
  avg: number;
}

function fallbackInitials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function StatsPanel({ stats }: StatsPanelProps) {
  const t = useTranslations("room");
  const locale = useLocale();
  const presence = useRoomStore((s) => s.presence);

  const slotFmt = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });

  // 从快照派生的每成员基础聚合。
  const byMember = new Map<string, MemberAggregate>();
  for (const c of stats.checkIns) {
    const key = c.userId ?? c.id;
    const name = c.userId ? c.userName || c.userUsername || t("stats.anon") : t("stats.anon");
    const existing = byMember.get(key);
    if (existing) {
      existing.count += 1;
      existing.avg += c.rating;
    } else {
      byMember.set(key, {
        key,
        name,
        image: null,
        count: 1,
        avg: c.rating,
      });
    }
  }
  const aggregates = [...byMember.values()]
    .map((a) => ({ ...a, avg: a.count > 0 ? a.avg / a.count : 0 }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="flex flex-col gap-6 p-4">
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Users className="h-4 w-4" />
          {t("stats.presentNow")}
        </h3>
        {presence.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("stats.empty")}</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {presence.map((p) => (
              <div key={p.userId} className="flex items-center gap-2">
                <Avatar className="h-7 w-7">
                  {p.image ? <AvatarImage src={p.image} alt={p.name} /> : null}
                  <AvatarFallback className="text-xs">
                    {fallbackInitials(p.name || p.username)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm text-foreground-secondary">{p.name || p.username}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {aggregates.length > 0 ? (
        <section>
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            {t("stats.totalCheckIns", { count: stats.totalCheckIns })}
          </h3>
          <div className="flex flex-wrap gap-2">
            {aggregates.map((a) => (
              <Badge key={a.key} variant="neutral" size="md">
                {a.name}: {a.count} · {a.avg.toFixed(1)}
              </Badge>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <BarChart3 className="h-4 w-4" />
          {t("stats.recentTitle")}
        </h3>
        {stats.checkIns.length === 0 ? (
          <EmptyState icon={<BarChart3 className="h-8 w-8" />} title={t("stats.empty")} />
        ) : (
          <Card variant="flat" padding="none">
            <Table>
              <THead>
                <TR>
                  <TH>{t("stats.colUser")}</TH>
                  <TH>{t("stats.colSlot")}</TH>
                  <TH>{t("stats.colRating")}</TH>
                  <TH>{t("stats.colNote")}</TH>
                </TR>
              </THead>
              <TBody>
                {stats.checkIns.map((c) => {
                  const name = c.userId
                    ? c.userName || c.userUsername || t("stats.anon")
                    : t("stats.anon");
                  return (
                    <TR key={c.id}>
                      <TD>{name}</TD>
                      <TD>
                        {slotFmt.format(c.slotStart)} – {timeFmt.format(c.slotEnd)}
                      </TD>
                      <TD>
                        <Badge variant={c.rating > 0 ? "success" : "neutral"} size="sm">
                          {c.rating}/5
                        </Badge>
                      </TD>
                      <TD>{c.note?.trim() ? c.note : t("stats.noNote")}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </Card>
        )}
      </section>
    </div>
  );
}
