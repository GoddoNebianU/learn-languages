import { useTranslation } from "@lernu/i18n/react";

import { Badge } from "@goddonebianu/design-system/badge";

import { ClickableWords } from "@/components/ui/clickable-words";
import { SpeakButtons } from "@/components/ui/speak-buttons";
import { formatIpaDisplay } from "@/lib/ipa";
import type { DictionaryEntry as DictionaryEntryData } from "@/lib/lang-types";

interface DictionaryEntryProps {
  entry: DictionaryEntryData;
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
  const { t } = useTranslation();

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        {entry.ipa && (
          <span className="text-lg text-foreground-secondary">{formatIpaDisplay(entry.ipa)}</span>
        )}
        {entry.partOfSpeech && (
          <Badge variant="primary" size="lg">
            {entry.partOfSpeech}
          </Badge>
        )}
      </div>

      <div className="mb-3">
        <h3 className="mb-1 text-sm font-semibold text-foreground-secondary">
          {t("dictionary.definition")}
        </h3>
        <p className="text-foreground">{entry.definition}</p>
      </div>

      {entry.example && (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-foreground-secondary">
            {t("dictionary.example")}
          </h3>
          <div className="flex items-center gap-2">
            <p className="border-l-4 border-primary-500 pl-4 text-foreground-secondary">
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
