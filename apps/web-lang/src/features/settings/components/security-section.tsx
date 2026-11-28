import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";

import { authClient } from "@/lib/auth-client";
import { LENGTH_MIN_PASSWORD } from "@/lib/constants";
import { useAuthToast } from "@/lib/use-auth-toast";

export function SecuritySection() {
  const { t } = useTranslation();
  const { handleError } = useAuthToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPending, setIsPending] = useState(false);

  const handleChangePassword = async () => {
    if (newPassword.length < LENGTH_MIN_PASSWORD) {
      toast.error(t("user_profile.edit.passwordTooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("user_profile.edit.passwordMismatch"));
      return;
    }

    setIsPending(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        handleError(error, t("user_profile.edit.passwordChangeFailed"));
      } else {
        toast.success(t("user_profile.edit.passwordChanged"));
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (error) {
      handleError(error, t("user_profile.edit.passwordChangeFailed"));
    } finally {
      setIsPending(false);
    }
  };

  const canSubmit = !!currentPassword && !!newPassword && !!confirmPassword && !isPending;

  return (
    <Card variant="flat" padding="md" className="space-y-4">
      <Field label={t("user_profile.edit.currentPassword")}>
        <Input
          variant="bordered"
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <Field
        label={t("user_profile.edit.newPassword")}
        helperText={t("user_profile.edit.newPasswordHelper")}
      >
        <Input
          variant="bordered"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <Field label={t("user_profile.edit.confirmPassword")}>
        <Input
          variant="bordered"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="••••••••"
        />
      </Field>
      <div className="flex justify-end">
        <Button
          variant="default"
          onClick={() => void handleChangePassword()}
          loading={isPending}
          disabled={!canSubmit}
        >
          {t("user_profile.edit.changePassword")}
        </Button>
      </div>
    </Card>
  );
}
