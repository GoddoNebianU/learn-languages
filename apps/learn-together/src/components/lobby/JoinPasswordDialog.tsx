"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@goddonebianu/design-system/dialog";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Label } from "@goddonebianu/design-system/label";
import { joinRoom } from "@/modules/room/room-action";
import type { ActionRoomSummary } from "@/modules/room/room-action-dto";

const PASSWORD_MAX = 100;

interface JoinPasswordDialogProps {
  /** The room awaiting a password, or null when the gate is closed. */
  room: ActionRoomSummary | null;
  onClose: () => void;
}

/**
 * Password gate for a protected room. Controlled by the parent (open iff
 * `room` is non-null): the form lives in a child mounted only while the dialog
 * is open, so Radix unmounts it on close and the password input resets itself
 * — no state-reset effect (which the React Hooks rule discourages). The child
 * binds its own `useTranslations("lobby")` (rather than receiving a translator
 * prop) so the i18n dead-key analyzer can statically link the `joinDialog.*`
 * calls to the lobby namespace.
 */
export function JoinPasswordDialog({ room, onClose }: JoinPasswordDialogProps) {
  return (
    <Dialog
      open={room !== null}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent>
        {room ? <JoinForm key={room.id} room={room} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

interface JoinFormProps {
  room: ActionRoomSummary;
  onClose: () => void;
}

function JoinForm({ room, onClose }: JoinFormProps) {
  const t = useTranslations("lobby");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await joinRoom({ roomId: room.id, password });
      if (result.success) {
        toast.success(t("joinDialog.success"));
        onClose();
        router.push(`/rooms/${room.id}`);
      } else {
        toast.error(t("joinDialog.errorGeneric"));
      }
    } catch {
      toast.error(t("joinDialog.errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{t("joinDialog.title")}</DialogTitle>
        <DialogDescription>{t("joinDialog.description", { name: room.name })}</DialogDescription>
      </DialogHeader>
      <div className="mt-4 flex flex-col gap-2">
        <Label htmlFor="join-room-password">{t("joinDialog.passwordLabel")}</Label>
        <Input
          id="join-room-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t("joinDialog.passwordPlaceholder")}
          maxLength={PASSWORD_MAX}
          autoComplete="current-password"
          required
        />
      </div>
      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
          {t("joinDialog.cancel")}
        </Button>
        <Button type="submit" loading={submitting}>
          {t("joinDialog.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
