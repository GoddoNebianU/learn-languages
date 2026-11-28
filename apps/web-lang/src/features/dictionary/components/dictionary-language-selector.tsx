import { useTranslation } from "@lernu/i18n/react";

import { LanguageSelector as SharedLanguageSelector } from "@/components/ui/language-selector";

interface DictionaryLanguageSelectorProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}

/** Dictionary-language selector with the localized "other language" placeholder. */
export function DictionaryLanguageSelector({
  label,
  hint,
  value,
  onChange,
}: DictionaryLanguageSelectorProps) {
  const { t } = useTranslation();

  return (
    <SharedLanguageSelector
      label={label}
      hint={hint}
      value={value}
      onChange={onChange}
      otherPlaceholder={t("dictionary.otherLanguagePlaceholder")}
    />
  );
}
