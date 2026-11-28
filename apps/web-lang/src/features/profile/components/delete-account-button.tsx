import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";

import { callAction } from "@/lib/api";
import { useAuthToast } from "@/lib/use-auth-toast";

interface DeleteAccountButtonProps {
  username: string;
}

/** Host login URL used after the server has deleted the account + session. */
const HOST_LOGIN_URL = "https://lernu.cc/login";

export function DeleteAccountButton({ username }: DeleteAccountButtonProps) {
  const { t } = useTranslation();
  const { handleResultMessage } = useAuthToast();
  const [showModal, setShowModal] = useState(false);
  const [confirmUsername, setConfirmUsername] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (confirmUsername !== username) {
      toast.error(t("user_profile.deleteAccount.usernameMismatch"));
      return;
    }

    setLoading(true);
    try {
      const result = await callAction("deleteAccount");
      if (result.success) {
        // The DB session is revoked server-side; the host clears the parent
        // domain cookie, so give the browser a full-page host trip.
        window.location.assign(HOST_LOGIN_URL);
      } else {
        handleResultMessage(result.message, t("user_profile.deleteAccount.failed"));
      }
    } catch {
      toast.error(t("user_profile.deleteAccount.failed"));
    } finally {
      setLoading(false);
      setShowModal(false);
    }
  };

  return (
    <>
      <Button
        variant="link"
        onClick={() => setShowModal(true)}
        className="text-xs text-gray-400 hover:text-red-500"
      >
        {t("user_profile.deleteAccount.button")}
      </Button>

      <Modal open={showModal} onClose={() => setShowModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold text-red-600">
            {t("user_profile.deleteAccount.title")}
          </h2>

          <div className="space-y-4">
            <p className="text-gray-700">{t("user_profile.deleteAccount.warning")}</p>

            <ul className="list-inside list-disc space-y-1 text-sm text-gray-600">
              <li>{t("user_profile.deleteAccount.warningDecks")}</li>
              <li>{t("user_profile.deleteAccount.warningCards")}</li>
              <li>{t("user_profile.deleteAccount.warningHistory")}</li>
              <li>{t("user_profile.deleteAccount.warningPermanent")}</li>
            </ul>

            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("user_profile.deleteAccount.confirmLabel")}{" "}
                <span className="font-mono font-bold">{username}</span>
              </label>
              <Input
                type="text"
                value={confirmUsername}
                onChange={(event) => setConfirmUsername(event.target.value)}
                variant="bordered"
                placeholder={username}
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              {t("user_profile.deleteAccount.cancel")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handleDelete()}
              loading={loading}
              disabled={confirmUsername !== username}
            >
              {t("user_profile.deleteAccount.confirm")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
