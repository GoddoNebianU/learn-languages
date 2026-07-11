"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { User, ShieldCheck } from "lucide-react";
import { Card } from "@/design-system/card";
import { Input } from "@/design-system/input";
import { Textarea } from "@/design-system/textarea";
import { Field } from "@/design-system/field";
import { Button } from "@/design-system/button";
import { authClient } from "@/lib/auth/auth-client";
import { actionUpdateOwnProfile } from "@/modules/auth/auth-action";
import { LENGTH_MIN_PASSWORD } from "@/shared/constants/constant";

interface ProfileEditorProps {
  initialDisplayUsername: string | null;
  initialBio: string | null;
  initialImage: string | null;
}

function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card variant="bordered" padding="md" className="mb-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500">
          {icon}
        </span>
        <div>
          <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-gray-500">{description}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

export function ProfileEditor({
  initialDisplayUsername,
  initialBio,
  initialImage,
}: ProfileEditorProps) {
  const t = useTranslations("user_profile.edit");
  const router = useRouter();

  const [displayUsername, setDisplayUsername] = useState(initialDisplayUsername ?? "");
  const [bio, setBio] = useState(initialBio ?? "");
  const [image, setImage] = useState(initialImage ?? "");
  const [isPendingProfile, startProfileTransition] = useTransition();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPendingPassword, startPasswordTransition] = useTransition();

  function handleSaveProfile() {
    startProfileTransition(async () => {
      const result = await actionUpdateOwnProfile({
        displayUsername: displayUsername.trim() || null,
        bio: bio.trim() || null,
        image: image.trim() || null,
      });
      if (result.success) {
        toast.success(t("profileSaved"));
        router.refresh();
      } else {
        toast.error(result.message || t("profileSaveFailed"));
      }
    });
  }

  function handleChangePassword() {
    if (newPassword.length < LENGTH_MIN_PASSWORD) {
      toast.error(t("passwordTooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("passwordMismatch"));
      return;
    }
    startPasswordTransition(async () => {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        toast.error(error.message || t("passwordChangeFailed"));
      } else {
        toast.success(t("passwordChanged"));
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    });
  }

  const canChangePassword =
    !!currentPassword && !!newPassword && !!confirmPassword && !isPendingPassword;

  return (
    <>
      <SectionCard
        icon={<User size={18} />}
        title={t("profileTitle")}
        description={t("profileDesc")}
      >
        <div className="space-y-4">
          <Field label={t("displayName")}>
            <Input
              variant="bordered"
              value={displayUsername}
              onChange={(e) => setDisplayUsername(e.target.value)}
              placeholder={t("displayNamePlaceholder")}
            />
          </Field>
          <Field label={t("bio")} helperText={t("bioHelper")}>
            <Textarea
              variant="bordered"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t("bioPlaceholder")}
              rows={3}
            />
          </Field>
          <Field label={t("avatarUrl")} helperText={t("avatarUrlHelper")}>
            <Input
              variant="bordered"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://..."
            />
          </Field>
          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={handleSaveProfile}
              loading={isPendingProfile}
              disabled={isPendingProfile}
            >
              {t("save")}
            </Button>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon={<ShieldCheck size={18} />}
        title={t("securityTitle")}
        description={t("securityDesc")}
      >
        <div className="space-y-4">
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
              variant="light"
              onClick={handleChangePassword}
              loading={isPendingPassword}
              disabled={!canChangePassword}
            >
              {t("changePassword")}
            </Button>
          </div>
        </div>
      </SectionCard>
    </>
  );
}
