import { useState } from "react";
import { useTranslation } from "@lernu/i18n/react";

import { Card } from "@goddonebianu/design-system/card";
import { Field } from "@goddonebianu/design-system/field";
import { Select } from "@goddonebianu/design-system/select";
import { Switch } from "@goddonebianu/design-system/switch";

import { DICT_LANGUAGES, getDictDefLang, setDictDefLang } from "@/lib/dictionary";
import {
  TTS_SPEED_OPTIONS,
  getSrtAutoPause,
  getTtsSpeed,
  setSrtAutoPause,
  setTtsSpeed,
} from "@/lib/preferences";

export function LearningSection() {
  const { t } = useTranslation();
  const [dictLang, setDictLang] = useState(getDictDefLang);
  const [ttsSpeed, setTtsSpeedState] = useState(getTtsSpeed);
  const [srtAutoPause, setSrtAutoPauseState] = useState(getSrtAutoPause);

  return (
    <Card variant="flat" padding="md" className="space-y-6">
      <Field
        label={t("settings.dictionaryLanguage")}
        helperText={t("settings.dictionaryLanguageDesc")}
      >
        <div className="max-w-xs">
          <Select
            variant="bordered"
            value={dictLang}
            onChange={(event) => {
              setDictLang(event.target.value);
              setDictDefLang(event.target.value);
            }}
          >
            {DICT_LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </Select>
        </div>
      </Field>

      <Field label={t("settings.ttsSpeed")} helperText={t("settings.ttsSpeedDesc")}>
        <div className="max-w-xs">
          <Select
            variant="bordered"
            value={String(ttsSpeed)}
            onChange={(event) => {
              const next = Number(event.target.value);
              setTtsSpeedState(next);
              setTtsSpeed(next);
            }}
          >
            {TTS_SPEED_OPTIONS.map((option) => (
              <option key={option.value} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      </Field>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-700">{t("settings.srtAutoPause")}</p>
          <p className="mt-0.5 text-sm text-gray-500">{t("settings.srtAutoPauseDesc")}</p>
        </div>
        <Switch
          checked={srtAutoPause}
          onCheckedChange={(checked) => {
            setSrtAutoPauseState(checked);
            setSrtAutoPause(checked);
          }}
        />
      </div>
    </Card>
  );
}
