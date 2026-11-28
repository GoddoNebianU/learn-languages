/**
 * Saved text-speaker items list (localStorage-backed). Uses a design-system
 * modal instead of a native browser dialog.
 */
import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { Trash2 } from "lucide-react";

import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Modal } from "@goddonebianu/design-system/modal";

import { formatIpaDisplay } from "@/lib/ipa";
import { getLocalStorageOperator } from "@/lib/local-storage";

import { textSpeakerArraySchema, type TextSpeakerItem } from "../types";

const STORAGE_KEY = "text-speaker";

interface TextCardProps {
  item: TextSpeakerItem;
  onUse: (item: TextSpeakerItem) => void;
  onDelete: (item: TextSpeakerItem) => void;
}

function TextCard({ item, onUse, onDelete }: TextCardProps) {
  const { t } = useTranslation();

  return (
    <div className="m-2 grid grid-cols-8 rounded-lg border-b border-gray-200 bg-gray-100 p-2">
      <button
        type="button"
        className="col-span-7 cursor-pointer text-left"
        onClick={() => onUse(item)}
      >
        <div className="max-h-26 overflow-y-auto text-3xl">{item.text}</div>
        <div className="max-h-16 overflow-x-auto overflow-y-auto text-xl whitespace-nowrap text-gray-600">
          {formatIpaDisplay(item.ipa)}
        </div>
      </button>
      <div className="m-2 flex items-center justify-center border-l-2 border-gray-300">
        <IconButton
          onClick={() => onDelete(item)}
          aria-label={t("text_speaker.delete")}
          title={t("text_speaker.delete")}
          tone="danger"
          size={22}
        >
          <Trash2 />
        </IconButton>
      </div>
    </div>
  );
}

interface SaveListProps {
  show?: boolean;
  handleUse: (item: TextSpeakerItem) => void;
}

export function SaveList({ show = false, handleUse }: SaveListProps) {
  const { t } = useTranslation();
  const { get, set } = getLocalStorageOperator(STORAGE_KEY, textSpeakerArraySchema);
  const [data, setData] = useState<TextSpeakerItem[] | null>(() => get());
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);

  const refresh = () => {
    setData(get());
  };

  const handleDelete = (item: TextSpeakerItem) => {
    const current = get();
    if (!current) return;

    const index = current.findIndex((entry) => entry.text === item.text);
    if (index === -1) return;

    current.splice(index, 1);
    set(current);
    refresh();
  };

  const confirmDeleteAll = () => {
    set([]);
    refresh();
    setShowDeleteAllModal(false);
  };

  if (!show || !data) return null;

  return (
    <>
      <div className="mx-4 my-4 rounded-lg border border-gray-200 p-2 md:mx-32">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm text-gray-600">{t("text_speaker.saved")}</p>
          <Button
            variant="link"
            onClick={() => setShowDeleteAllModal(true)}
            className="text-xs text-gray-500 hover:text-gray-800"
          >
            {t("text_speaker.clearAll")}
          </Button>
        </div>
        <ul className="divide-y divide-gray-100">
          {data.map((item, index) => (
            <li key={`${item.text}-${index}`}>
              <TextCard item={item} onUse={handleUse} onDelete={handleDelete} />
            </li>
          ))}
        </ul>
      </div>

      <Modal open={showDeleteAllModal} onClose={() => setShowDeleteAllModal(false)}>
        <div className="p-6">
          <h2 className="mb-4 text-xl font-bold text-red-600">{t("text_speaker.deleteAll")}</h2>
          <p className="text-gray-700">{t("text_speaker.confirmDeleteAll")}</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setShowDeleteAllModal(false)}>
              {t("text_speaker.cancel")}
            </Button>
            <Button variant="secondary" onClick={confirmDeleteAll}>
              {t("text_speaker.deleteAll")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
