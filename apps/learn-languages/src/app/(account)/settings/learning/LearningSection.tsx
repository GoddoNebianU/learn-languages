"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Select } from "@goddonebianu/design-system/select";
import { Switch } from "@goddonebianu/design-system/switch";
import { Field } from "@goddonebianu/design-system/field";
import { Card } from "@goddonebianu/design-system/card";
import { DICT_LANGUAGES, getDictDefLang, setDictDefLang } from "@/shared/constants/dictionary";
import {
  TTS_SPEED_OPTIONS,
  getTtsSpeed,
  setTtsSpeed,
  getSrtAutoPause,
  setSrtAutoPause,
} from "@/shared/constants/preferences";

export function LearningSection() {
  const t = useTranslations("settings");
  const [dictLang, setDictLang] = useState("english");
  const [ttsSpeed, setTtsSpeedState] = useState(1);
  const [srtAutoPause, setSrtAutoPauseState] = useState(true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync settings from server data on mount
    setDictLang(getDictDefLang());
    setTtsSpeedState(getTtsSpeed());
    setSrtAutoPauseState(getSrtAutoPause());
  }, []);

  return (
    <Card variant="flat" padding="md" className="space-y-6">
      <Field label={t("dictionaryLanguage")} helperText={t("dictionaryLanguageDesc")}>
        <div className="max-w-xs">
          <Select
            variant="bordered"
            value={dictLang}
            onChange={(e) => {
              setDictLang(e.target.value);
              setDictDefLang(e.target.value);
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

      <Field label={t("ttsSpeed")} helperText={t("ttsSpeedDesc")}>
        <div className="max-w-xs">
          <Select
            variant="bordered"
            value={String(ttsSpeed)}
            onChange={(e) => {
              const next = Number(e.target.value);
              setTtsSpeedState(next);
              setTtsSpeed(next);
            }}
          >
            {TTS_SPEED_OPTIONS.map((opt) => (
              <option key={opt.value} value={String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </Field>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-700">{t("srtAutoPause")}</p>
          <p className="mt-0.5 text-sm text-gray-500">{t("srtAutoPauseDesc")}</p>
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
