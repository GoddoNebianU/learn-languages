import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Field } from "@goddonebianu/design-system/field";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";

import { SignInPrompt } from "@/components/settings/sign-in-prompt";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { sessionQueryKey } from "@/lib/queries";
import { useAuthToast } from "@/lib/use-auth-toast";
import { currentUserProfileSchema } from "@/features/profile/types";

export function ProfileSettingsForm() {
  const { t } = useTranslation();
  const { handleResultMessage } = useAuthToast();
  const queryClient = useQueryClient();
  const [loaded, setLoaded] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [displayUsername, setDisplayUsername] = useState("");
  const [bio, setBio] = useState("");
  const [image, setImage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getCurrentUserProfile");
        const profile = parseActionData(currentUserProfileSchema, result);
        if (cancelled) return;
        if (profile) {
          setSignedIn(true);
          setDisplayUsername(profile.displayUsername ?? "");
          setBio(profile.bio ?? "");
          setImage(profile.image ?? "");
        }
      } catch {
        setSignedIn(false);
      }
      if (!cancelled) setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await callAction("updateOwnProfile", {
        displayUsername: displayUsername.trim() || null,
        bio: bio.trim() || null,
        image: image.trim() || null,
      });
      if (result.success) {
        toast.success(t("user_profile.edit.profileSaved"));
        await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
      } else {
        handleResultMessage(result.message, t("user_profile.edit.profileSaveFailed"));
      }
    } catch {
      toast.error(t("user_profile.edit.profileSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return null;

  if (!signedIn) {
    return (
      <SignInPrompt
        requireAuth={t("settings.requireAuth")}
        signIn={t("settings.nav.signIn")}
        redirectPath="/settings/profile"
      />
    );
  }

  return (
    <Card variant="flat" padding="md" className="space-y-4">
      <Field label={t("user_profile.edit.displayName")}>
        <Input
          variant="bordered"
          value={displayUsername}
          onChange={(event) => setDisplayUsername(event.target.value)}
          placeholder={t("user_profile.edit.displayNamePlaceholder")}
        />
      </Field>
      <Field label={t("user_profile.edit.bio")} helperText={t("user_profile.edit.bioHelper")}>
        <Textarea
          variant="bordered"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder={t("user_profile.edit.bioPlaceholder")}
          rows={3}
        />
      </Field>
      <Field
        label={t("user_profile.edit.avatarUrl")}
        helperText={t("user_profile.edit.avatarUrlHelper")}
      >
        <Input
          variant="bordered"
          value={image}
          onChange={(event) => setImage(event.target.value)}
          placeholder="https://..."
        />
      </Field>
      <div className="flex justify-end">
        <Button
          variant="default"
          onClick={() => void handleSave()}
          loading={saving}
          disabled={saving}
        >
          {t("user_profile.edit.save")}
        </Button>
      </div>
    </Card>
  );
}
