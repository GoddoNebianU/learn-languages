"use client";

/**
 * CheckInDialog —— 打卡 slot 结束时出现的自评提示（T23）。由房间 store 的
 * `checkInDue` 驱动（由 sync 设置，T21/T22）。
 *
 * rating 0-5：0 = "没学"（note 可选）；1-5 = 自评（note 必填 —— "简述你学了
 * 什么"）。3 分钟倒计时（CHECKIN_WINDOW_MS）显示剩余宽限时间；到 0 时对话框本地
 * 关闭。真正的 auto-0 在服务端（T21 sync 为在线用户，Cron 为离线）—— 此倒计时
 * 仅是客户端 UX 引导，绝非真源（Metis#6）。
 *
 * 所有时间引用用服务端墙上时钟（store.serverTime，每次 sync 刷新）作锚并在 sync
 * 间本地计时；service 在提交时服务端重新校验窗口，所以偏斜的客户端时钟只会在
 * 那里得到一个"窗口已关"错误，而非错误写入。
 */

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Timer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@goddonebianu/design-system/dialog";
import { Range } from "@goddonebianu/design-system/range";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { Button } from "@goddonebianu/design-system/button";
import { Label } from "@goddonebianu/design-system/label";
import { CHECKIN_WINDOW_MS } from "@/config/app";
import { submitCheckIn } from "@/modules/checkin/checkin-action";
import {
  isNoteFilled,
  isNoteRequired,
  isValidRating,
  normalizeNote,
} from "@/modules/checkin/checkin-service-dto";
import { useRoomStore } from "./room-store";

interface CheckInDialogProps {
  roomId: string;
}

function slotKey(slotStart: Date): string {
  return slotStart.getTime().toString();
}

function buildAnchor(serverTime: Date): { serverMs: number; localMs: number } {
  return { serverMs: serverTime.getTime(), localMs: Date.now() };
}

export function CheckInDialog({ roomId }: CheckInDialogProps) {
  const t = useTranslations("room");
  const checkInDue = useRoomStore((s) => s.checkInDue);
  const serverTime = useRoomStore((s) => s.serverTime);
  const clearCheckInDue = useRoomStore((s) => s.clearCheckInDue);

  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // 是 state（不是 ref），因为它直接驱动 `open` prop —— 变化必须触发重渲染以
  // 关闭对话框。防止在下一个 sync 清除 checkInDue 前对同一 slot 自动重开。
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ serverMs: number; localMs: number } | null>(
    serverTime ? buildAnchor(serverTime) : null
  );
  const [localTick, setLocalTick] = useState(() => Date.now());

  const currentKey = checkInDue ? slotKey(checkInDue.slotStart) : null;

  // React 的"在 render 期间调整 state"模式，用于跟踪外部值的派生 state ——
  // 避免 setState-in-effect（react-hooks 规则）。见
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [trackedServerTime, setTrackedServerTime] = useState(serverTime);
  if (serverTime !== trackedServerTime) {
    setTrackedServerTime(serverTime);
    setAnchor(serverTime ? buildAnchor(serverTime) : null);
  }
  const [resetKey, setResetKey] = useState<string | null>(currentKey);
  if (currentKey !== resetKey) {
    setResetKey(currentKey);
    if (currentKey !== null) {
      setRating(0);
      setNote("");
    }
  }

  // 1s 本地倒计时 ticker（setState 在 interval 回调里，不在 effect body 里 ——
  // 标准的"订阅时钟"模式）。
  useEffect(() => {
    const id = setInterval(() => setLocalTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // 外推剩余窗口 ms：deadline = slotEnd + CHECKIN_WINDOW_MS。
  let remainingMs = CHECKIN_WINDOW_MS;
  if (checkInDue && anchor) {
    const deadline = checkInDue.slotEnd.getTime() + CHECKIN_WINDOW_MS;
    const estimatedServerNow = anchor.serverMs + (localTick - anchor.localMs);
    remainingMs = Math.max(0, deadline - estimatedServerNow);
  }
  const seconds = Math.ceil(remainingMs / 1000);

  // 仅当某 slot 到期、用户未 dismiss 此 slot、且倒计时未过期时打开。
  // `remainingMs > 0` 从一个固定 deadline（slotEnd + CHECKIN_WINDOW_MS）派生 ——
  // 单调递减到 0，所以到期关闭无需 effect/setState；`open` 直接翻转 false。真正的
  // auto-0 写在服务端（T21 sync/Cron）。
  const open = checkInDue !== null && dismissedKey !== currentKey && remainingMs > 0;

  function handleOpenChange(next: boolean) {
    if (!next && checkInDue) {
      setDismissedKey(slotKey(checkInDue.slotStart));
    }
  }

  const noteNeeded = isNoteRequired(rating);
  const noteOk = isNoteFilled(rating, note);
  const canSubmit = isValidRating(rating) && noteOk && !submitting;

  async function handleSubmit() {
    if (!checkInDue || !canSubmit) return;
    setSubmitting(true);
    const slot = checkInDue;
    try {
      const result = await submitCheckIn({
        roomId,
        slotStart: slot.slotStart,
        slotEnd: slot.slotEnd,
        rating,
        note: normalizeNote(note),
      });
      if (result.success) {
        toast.success(t("checkin.success"));
        setDismissedKey(slotKey(slot.slotStart));
        clearCheckInDue();
      } else {
        toast.error(t("checkin.failed"));
      }
    } catch {
      toast.error(t("checkin.failed"));
    } finally {
      setSubmitting(false);
    }
  }

  if (!checkInDue) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("checkin.title")}</DialogTitle>
          <DialogDescription>{t("checkin.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Timer className="h-4 w-4" />
          {seconds > 0 ? t("checkin.timer", { seconds }) : t("checkin.timerExpired")}
        </div>

        <div className="flex flex-col gap-2">
          <Label>{t("checkin.ratingLabel")}</Label>
          <Range value={rating} min={0} max={5} step={1} onChange={setRating} />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>0</span>
            <span className="font-medium text-foreground">
              {rating === 0 ? t("checkin.rating0") : t("checkin.ratingValue", { rating })}
            </span>
            <span>5</span>
          </div>
        </div>

        {noteNeeded ? (
          <div className="flex flex-col gap-2">
            <Label>{t("checkin.noteLabel")}</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("checkin.notePlaceholder")}
              rows={3}
              error={!noteOk}
              aria-label={t("checkin.noteLabel")}
            />
            {!noteOk ? <p className="text-xs text-error-600">{t("checkin.noteRequired")}</p> : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            onClick={() => void handleSubmit()}
            loading={submitting}
            disabled={!canSubmit}
          >
            {t("checkin.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
