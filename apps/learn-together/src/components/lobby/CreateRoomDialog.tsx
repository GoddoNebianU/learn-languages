"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@goddonebianu/design-system/dialog";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Label } from "@goddonebianu/design-system/label";
import { createRoom } from "@/modules/room/room-action";

const NAME_MAX = 100;
const DESC_MAX = 2000;
const PASSWORD_MAX = 100;

/** Self-contained create-room dialog: trigger, form, action call, navigation. */
export function CreateRoomDialog() {
  const t = useTranslations("lobby");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function resetForm() {
    setName("");
    setDescription("");
    setPassword("");
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) resetForm();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error(t("createDialog.errorNameRequired"));
      return;
    }
    setSubmitting(true);
    try {
      const result = await createRoom({
        name: trimmedName,
        description: description.trim() || undefined,
        password: password || undefined,
      });
      if (result.success && result.roomId) {
        toast.success(t("createDialog.success"));
        handleOpenChange(false);
        router.push(`/rooms/${result.roomId}`);
      } else {
        toast.error(t("createDialog.errorGeneric"));
      }
    } catch {
      toast.error(t("createDialog.errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button leftIcon={<Plus className="h-4 w-4" />}>{t("create")}</Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t("createDialog.title")}</DialogTitle>
            <DialogDescription>{t("createDialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-room-name">{t("createDialog.nameLabel")}</Label>
              <Input
                id="create-room-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("createDialog.namePlaceholder")}
                maxLength={NAME_MAX}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-room-desc">{t("createDialog.descriptionLabel")}</Label>
              <Input
                id="create-room-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("createDialog.descriptionPlaceholder")}
                maxLength={DESC_MAX}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-room-password">{t("createDialog.passwordLabel")}</Label>
              <Input
                id="create-room-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("createDialog.passwordPlaceholder")}
                maxLength={PASSWORD_MAX}
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground">{t("createDialog.passwordHint")}</p>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              {t("createDialog.cancel")}
            </Button>
            <Button type="submit" loading={submitting}>
              {t("createDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
