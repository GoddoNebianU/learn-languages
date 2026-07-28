"use client";

import { Modal } from "@goddonebianu/design-system/modal";
import { DictionaryPanel } from "@/components/ui/DictionaryPanel";

interface DictionaryModalProps {
  word: string;
  queryLang: string;
  defLang: string;
  context?: string;
  onClose: () => void;
}

export function DictionaryModal({
  word,
  queryLang,
  defLang,
  context,
  onClose,
}: DictionaryModalProps) {
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      className="overflow-visible bg-transparent p-0 shadow-none"
    >
      <div className="max-h-[70vh]">
        <DictionaryPanel
          word={word}
          queryLang={queryLang}
          defLang={defLang}
          context={context}
          onClose={onClose}
        />
      </div>
    </Modal>
  );
}
