"use client";

import { type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { TSharedItem } from "@/shared/types/dictionary-type";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { InflectionNote } from "@/components/ui/InflectionNote";
import { DictionaryEntry } from "./DictionaryEntry";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";

/**
 * Shared rendering for a dictionary-lookup result body: standard-form heading
 * (+ TTS), inflection note, and entry list.
 *
 * Consolidates the near-identical JSX that lived in NormalMode and ReadingMode.
 * The component owns its own audio player and auth-toast wiring so callers
 * don't repeat those hook calls — they only supply the result data, the word-
 * click handler, and an optional `actions` slot for header buttons (save to
 * deck, re-lookup, delete, etc.).
 *
 * The surrounding `<Card>` / page chrome stays at the call site; this component
 * renders only the inner content.
 */
interface DictionaryResultProps {
  result: TSharedItem;
  isLoggedIn?: boolean;
  onClickWord: (word: string, context?: string) => void;
  /** Optional header actions rendered on the right side of the heading row. */
  actions?: ReactNode;
}

export function DictionaryResult({
  result,
  isLoggedIn,
  onClickWord,
  actions,
}: DictionaryResultProps) {
  const t = useTranslations("dictionary");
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
              onError={(err) => handleError(err, t("unexpectedError"))}
            />
          </h2>
          {result.inflectionNote && (
            <p className="mb-2 text-sm text-amber-600 bg-amber-50 rounded-md px-3 py-1.5 inline-block">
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
              onError={(err) => handleError(err, t("unexpectedError"))}
              onClickWord={onClickWord}
            />
          </div>
        ))}
      </div>
    </>
  );
}
