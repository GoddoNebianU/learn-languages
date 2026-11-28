/**
 * Shared body for dictionary lookup results: standard-form heading (+ TTS),
 * inflection note, and the entry list.
 *
 * Owns its audio player and auth-toast wiring; callers only supply data, the
 * word-click handler, and an optional title-row `actions` slot.
 */
import type { ReactNode } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { SpeakButtons } from "@/components/ui/speak-buttons";
import { InflectionNote } from "@/components/ui/inflection-note";
import { useAudioPlayer } from "@/hooks/use-audio-player";
import { useAuthToast } from "@/lib/use-auth-toast";
import type { DictionaryItem } from "@/lib/lang-types";

import { DictionaryEntry } from "./dictionary-entry";

interface DictionaryResultProps {
  result: DictionaryItem;
  isLoggedIn?: boolean;
  onClickWord: (word: string, context?: string) => void;
  /** Optional title-row actions (save to deck, re-search, delete, …). */
  actions?: ReactNode;
}

export function DictionaryResult({
  result,
  isLoggedIn,
  onClickWord,
  actions,
}: DictionaryResultProps) {
  const { t } = useTranslation();
  const { speak, playOrReplay, isLoading } = useAudioPlayer();
  const { handleError } = useAuthToast();

  return (
    <>
      <div className="mb-6 flex items-start justify-between">
        <div className="flex-1">
          <h2 className="mb-2 flex items-center gap-2 text-3xl font-bold text-gray-800">
            {result.standardForm}
            <SpeakButtons
              text={result.standardForm}
              playOrReplay={playOrReplay}
              regenerate={speak}
              isLoading={isLoading}
              isLoggedIn={isLoggedIn}
              onError={(error) => handleError(error, t("dictionary.unexpectedError"))}
            />
          </h2>
          {result.inflectionNote && (
            <p className="mb-2 inline-block rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-600">
              <InflectionNote note={result.inflectionNote} />
            </p>
          )}
        </div>
        {actions}
      </div>

      <div className="space-y-6">
        {result.entries.map((entry, index) => (
          <div key={index} className="border-t border-gray-200 pt-4">
            <DictionaryEntry
              entry={entry}
              speak={speak}
              playOrReplay={playOrReplay}
              isLoading={isLoading}
              isLoggedIn={isLoggedIn}
              onError={(error) => handleError(error, t("dictionary.unexpectedError"))}
              onClickWord={onClickWord}
            />
          </div>
        ))}
      </div>
    </>
  );
}
