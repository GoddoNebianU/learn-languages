"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useAuthToast } from "@/hooks/useAuthToast";
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";
import { Modal } from "@goddonebianu/design-system/modal";
import { actionDeleteAccount } from "@/modules/auth/auth-action";
import { hostLogoutUrl } from "@/lib/auth-redirect";

interface DeleteAccountButtonProps {
  username: string;
}

export function DeleteAccountButton({ username }: DeleteAccountButtonProps) {
  const t = useTranslations("user_profile");
  const { handleResultMessage } = useAuthToast();
  const [showModal, setShowModal] = useState(false);
  const [confirmUsername, setConfirmUsername] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (confirmUsername !== username) {
      toast.error(t("deleteAccount.usernameMismatch"));
      return;
    }

    setLoading(true);
    try {
      const result = await actionDeleteAccount();
      if (result.success) {
        // Account deleted + DB session revoked server-side. Now hand off to
        // the host: a subdomain response cannot delete a parent-domain
        // (.lernu.cc) cookie — only the host that set it can (RFC 6265).
        // Full-page navigation (not router.push) so the browser hits the
        // host origin and the host's /logout clears the cookie.
        window.location.href = hostLogoutUrl();
      } else {
        handleResultMessage(result.message, t("deleteAccount.failed"));
      }
    } catch {
      toast.error(t("deleteAccount.failed"));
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
        {t("deleteAccount.button")}
      </Button>

      <Modal open={showModal} onClose={() => setShowModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold text-red-600">{t("deleteAccount.title")}</h2>

          <div className="space-y-4">
            <p className="text-gray-700">{t("deleteAccount.warning")}</p>

            <ul className="list-inside list-disc space-y-1 text-sm text-gray-600">
              <li>{t("deleteAccount.warningDecks")}</li>
              <li>{t("deleteAccount.warningCards")}</li>
              <li>{t("deleteAccount.warningHistory")}</li>
              <li>{t("deleteAccount.warningPermanent")}</li>
            </ul>

            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                {t("deleteAccount.confirmLabel")}{" "}
                <span className="font-mono font-bold">{username}</span>
              </label>
              <Input
                type="text"
                value={confirmUsername}
                onChange={(e) => setConfirmUsername(e.target.value)}
                variant="bordered"
                placeholder={username}
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              {t("deleteAccount.cancel")}
            </Button>
            <Button
              variant="secondary"
              onClick={handleDelete}
              loading={loading}
              disabled={confirmUsername !== username}
            >
              {t("deleteAccount.confirm")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
