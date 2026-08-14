import type { TSharedEntry } from "@/shared/types/dictionary-type";
import { useTranslations } from "next-intl";
import { SpeakButtons } from "@/components/ui/SpeakButtons";
import { ClickableWords } from "@/components/ui/ClickableWords";
import { formatIpaDisplay } from "@/utils/string";

interface DictionaryEntryProps {
  entry: TSharedEntry;
  speak: (text: string) => Promise<void>;
  playOrReplay: (text: string) => Promise<void>;
  isLoading: boolean;
  onError?: (error: unknown) => void;
  isLoggedIn?: boolean;
  onClickWord: (word: string, context?: string) => void;
}

export function DictionaryEntry({
  entry,
  speak,
  playOrReplay,
  isLoading,
  onError,
  isLoggedIn,
  onClickWord,
}: DictionaryEntryProps) {
  const t = useTranslations("dictionary");

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        {entry.ipa && <span className="text-lg text-gray-600">{formatIpaDisplay(entry.ipa)}</span>}
        {entry.partOfSpeech && (
          <span className="rounded-full bg-[#35786f] px-3 py-1 text-sm text-white">
            {entry.partOfSpeech}
          </span>
        )}
      </div>

      <div className="mb-3">
        <h3 className="mb-1 text-sm font-semibold text-gray-700">{t("definition")}</h3>
        <p className="text-gray-800">{entry.definition}</p>
      </div>

      {entry.example && (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-gray-700">{t("example")}</h3>
          <div className="flex items-center gap-2">
            <p className="border-l-4 border-[#35786f] pl-4 text-gray-700">
              <ClickableWords onClick={onClickWord}>{entry.example}</ClickableWords>
            </p>
            <SpeakButtons
              text={entry.example}
              playOrReplay={playOrReplay}
              regenerate={speak}
              isLoading={isLoading}
              onError={onError}
              isLoggedIn={isLoggedIn}
            />
          </div>
        </div>
      )}
    </div>
  );
}
