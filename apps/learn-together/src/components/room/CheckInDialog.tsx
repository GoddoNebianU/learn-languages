"use client";

/**
 * CheckInDialog — the self-rating prompt that appears when a check-in slot
 * ends (T23). Driven by the room store's `checkInDue` (set by sync, T21/T22).
 *
 * Rating 0-5: 0 = "didn't study" (note optional); 1-5 = self-rating (note
 * REQUIRED — "briefly describe what you learned"). A 3-minute countdown
 * (CHECKIN_WINDOW_MS) shows the remaining grace time; when it hits 0 the
 * dialog closes locally. The actual auto-0 is server-side (T21 sync for online
 * users, Cron for offline) — this countdown is ONLY a client UX nudge, never
 * the source of truth (Metis#6).
 *
 * All time refs use the server's wall-clock (store.serverTime, refreshed every
 * sync) as the anchor and tick locally between syncs; the service re-checks
 * the window server-side on submit, so a skewed client clock just produces a
 * "window closed" error there rather than a wrong write.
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
  // State (not a ref) because it directly drives the `open` prop — a change
  // must trigger a re-render to close the dialog. Prevents auto-reopen for the
  // same slot before the next sync clears checkInDue.
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ serverMs: number; localMs: number } | null>(
    serverTime ? buildAnchor(serverTime) : null
  );
  const [localTick, setLocalTick] = useState(() => Date.now());

  const currentKey = checkInDue ? slotKey(checkInDue.slotStart) : null;

  // React's "adjust state during render" pattern for derived state that tracks
  // an external value — avoids setState-in-effect (react-hooks rule). See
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

  // 1s local countdown ticker (setState in the interval callback, not in the
  // effect body — standard "subscribe to a clock" pattern).
  useEffect(() => {
    const id = setInterval(() => setLocalTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Extrapolate remaining window ms: deadline = slotEnd + CHECKIN_WINDOW_MS.
  let remainingMs = CHECKIN_WINDOW_MS;
  if (checkInDue && anchor) {
    const deadline = checkInDue.slotEnd.getTime() + CHECKIN_WINDOW_MS;
    const estimatedServerNow = anchor.serverMs + (localTick - anchor.localMs);
    remainingMs = Math.max(0, deadline - estimatedServerNow);
  }
  const seconds = Math.ceil(remainingMs / 1000);

  // Open iff a slot is due, the user hasn't dismissed THIS slot, and the
  // countdown hasn't expired. `remainingMs > 0` is derived from a fixed
  // deadline (slotEnd + CHECKIN_WINDOW_MS) — monotonically decreases to 0, so
  // no effect/setState is needed to close on expiry; `open` simply flips
  // false. The actual auto-0 write happens server-side (T21 sync/Cron).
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
