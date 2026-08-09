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
  /** 等待密码的房间，或门关闭时为 null。 */
  room: ActionRoomSummary | null;
  onClose: () => void;
}

/**
 * 受保护房间的密码门。由父组件控制（仅当 `room` 非 null 时打开）：表单住在
 * 一个只在对话框打开时挂载的子组件里，所以 Radix 关闭时卸载它、密码输入自动
 * 重置 —— 无需 state-reset effect（React Hooks 规则不鼓励）。子组件绑定自己的
 * `useTranslations("lobby")`（而非接收 translator prop），使 i18n 死键分析器能
 * 静态地把 `joinDialog.*` 调用关联到 lobby 命名空间。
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
