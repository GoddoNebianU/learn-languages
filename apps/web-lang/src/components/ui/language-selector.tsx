/**
 * Language chip row + free-text override used by the dictionary settings and
 * translator pickers.
 */
import { Button } from "@goddonebianu/design-system/button";
import { Input } from "@goddonebianu/design-system/input";

import { POPULAR_LANGUAGES } from "@/lib/languages";

interface LanguageSelectorProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  otherPlaceholder: string;
}

export function LanguageSelector({
  label,
  hint,
  value,
  onChange,
  otherPlaceholder,
}: LanguageSelectorProps) {
  return (
    <div>
      <label className="mb-2 block text-sm text-gray-700">
        {label} ({hint})
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {POPULAR_LANGUAGES.map((language) => (
          <Button
            variant="secondary"
            key={language.code}
            type="button"
            onClick={() => onChange(language.nativeName)}
            className="px-3 text-sm"
          >
            {language.nativeName}
          </Button>
        ))}
        <Input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={otherPlaceholder}
          className="w-32 text-sm"
        />
      </div>
    </div>
  );
}
