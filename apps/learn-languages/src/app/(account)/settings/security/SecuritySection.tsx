"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Field } from "@goddonebianu/design-system/field";
import { Button } from "@goddonebianu/design-system/button";
import { authClient } from "@/lib/auth/auth-client";
import { LENGTH_MIN_PASSWORD } from "@/shared/constants/constant";

export function SecuritySection() {
  const t = useTranslations("user_profile.edit");
  const { handleError } = useAuthToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleChangePassword() {
    if (newPassword.length < LENGTH_MIN_PASSWORD) {
      toast.error(t("passwordTooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("passwordMismatch"));
      return;
    }
    startTransition(async () => {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        handleError(error, t("passwordChangeFailed"));
      } else {
        toast.success(t("passwordChanged"));
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    });
  }

  const canSubmit =
    !!currentPassword && !!newPassword && !!confirmPassword && !isPending;

  return (
    <Card variant="flat" padding="md" className="space-y-4">
      <Field label={t("currentPassword")}>
        <Input
          variant="bordered"
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <Field label={t("newPassword")} helperText={t("newPasswordHelper")}>
        <Input
          variant="bordered"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <Field label={t("confirmPassword")}>
        <Input
          variant="bordered"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <div className="flex justify-end">
        <Button
          variant="default"
          onClick={handleChangePassword}
          loading={isPending}
          disabled={!canSubmit}
        >
          {t("changePassword")}
        </Button>
      </div>
    </Card>
  );
}
