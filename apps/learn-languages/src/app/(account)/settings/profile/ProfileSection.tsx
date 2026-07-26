"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { Card } from "@goddonebianu/design-system/card";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { Field } from "@goddonebianu/design-system/field";
import { Button } from "@goddonebianu/design-system/button";
import { actionUpdateOwnProfile } from "@/modules/auth/auth-action";

interface ProfileSectionProps {
  initialDisplayUsername: string | null;
  initialBio: string | null;
  initialImage: string | null;
}

export function ProfileSection({
  initialDisplayUsername,
  initialBio,
  initialImage,
}: ProfileSectionProps) {
  const t = useTranslations("user_profile.edit");
  const router = useRouter();
  const { handleResultMessage } = useAuthToast();

  const [displayUsername, setDisplayUsername] = useState(initialDisplayUsername ?? "");
  const [bio, setBio] = useState(initialBio ?? "");
  const [image, setImage] = useState(initialImage ?? "");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      const result = await actionUpdateOwnProfile({
        displayUsername: displayUsername.trim() || null,
        bio: bio.trim() || null,
        image: image.trim() || null,
      });
      if (result.success) {
        toast.success(t("profileSaved"));
        router.refresh();
      } else {
        handleResultMessage(result.message, t("profileSaveFailed"));
      }
    });
  }

  return (
    <Card variant="flat" padding="md" className="space-y-4">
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
          variant="default"
          onClick={handleSave}
          loading={isPending}
          disabled={isPending}
        >
          {t("save")}
        </Button>
      </div>
    </Card>
  );
}
