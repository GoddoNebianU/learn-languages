/**
 * Text Speaker.
 *
 * Paste text → TTS playback with speed presets, optional auto-replay at the end
 * of playback, optional IPA generation, and a localStorage saved-items list.
 */
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { Gauge, Pause, Play, Repeat, Save, Square } from "lucide-react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";

import { useAudioPlayer } from "@/hooks/use-audio-player";
import { useCapabilities, useSession } from "@/lib/queries";
import { useAuthToast } from "@/lib/use-auth-toast";
import { genIPA, genLanguage } from "@/lib/ai-actions";
import { formatIpaDisplay } from "@/lib/ipa";
import { getLocalStorageOperator } from "@/lib/local-storage";
import { TTS_SPEED_OPTIONS, getTtsSpeed } from "@/lib/preferences";

import { SaveList } from "./save-list";
import { textSpeakerArraySchema, type TextSpeakerItem } from "../types";

const STORAGE_KEY = "text-speaker";

const TTS_LANGUAGES = [
  { value: "Auto", key: "text_speaker.languages.auto" },
  { value: "Chinese", key: "text_speaker.languages.chinese" },
  { value: "English", key: "text_speaker.languages.english" },
  { value: "Japanese", key: "text_speaker.languages.japanese" },
  { value: "Korean", key: "text_speaker.languages.korean" },
  { value: "French", key: "text_speaker.languages.french" },
  { value: "German", key: "text_speaker.languages.german" },
  { value: "Italian", key: "text_speaker.languages.italian" },
  { value: "Spanish", key: "text_speaker.languages.spanish" },
  { value: "Portuguese", key: "text_speaker.languages.portuguese" },
  { value: "Russian", key: "text_speaker.languages.russian" },
] as const;

export function TextSpeakerClient() {
  const { t } = useTranslation();
  const session = useSession();
  const capabilities = useCapabilities();
  const noSignup = !capabilities.signup;
  const isLoggedIn = noSignup || session.user !== null;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef("");

  const [showSpeedAdjust, setShowSpeedAdjust] = useState(false);
  const [showSaveList, setShowSaveList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ipaEnabled, setIpaEnabled] = useState(false);
  const [speed, setSpeed] = useState<number>(() => getTtsSpeed());
  const [autopause, setAutopause] = useState(true);
  const [language, setLanguage] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState("Auto");
  const [customLanguage, setCustomLanguage] = useState("");
  const [ipa, setIpa] = useState("");

  const {
    speak,
    replay,
    stop,
    reset,
    isPlaying,
    isLoading,
    hasAudio,
    audioRef,
    setSpeed: applySpeed,
  } = useAudioPlayer();
  const { showLoginToast } = useAuthToast();

  const { get: getFromLocalStorage, set: setIntoLocalStorage } = getLocalStorageOperator(
    STORAGE_KEY,
    textSpeakerArraySchema
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (!autopause) void replay();
    };
    audio.addEventListener("ended", handleEnded);
    return () => {
      audio.removeEventListener("ended", handleEnded);
    };
  }, [audioRef, autopause, replay]);

  const handleSpeak = async () => {
    if (isLoading) return;

    if (!isLoggedIn) {
      showLoginToast();
      return;
    }

    if (isPlaying) {
      stop();
      return;
    }

    if (hasAudio) {
      void replay();
      return;
    }

    if (!textRef.current.trim()) return;

    if (ipaEnabled && ipa.length === 0) {
      try {
        setIPAState(await genIPA(textRef.current));
      } catch (error) {
        console.error(t("text_speaker.ipaGenerationFailed"), error);
        setIPAState("");
      }
    }

    try {
      await speak(textRef.current);
    } catch (error) {
      console.error(t("text_speaker.audioPlaybackFailed"), error);
    }
  };

  const setIPAState = (value: string) => {
    setIpa(value);
  };

  const handleInputChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    textRef.current = event.target.value.trim();
    setLanguage(null);
    setSelectedLanguage("Auto");
    setCustomLanguage("");
    setIPAState("");
    reset();
  };

  const letMeSetSpeed = (nextSpeed: number) => () => {
    setSpeed(nextSpeed);
    applySpeed(nextSpeed);
    stop();
  };

  const handleUseItem = (item: TextSpeakerItem) => {
    if (textareaRef.current) textareaRef.current.value = item.text;
    textRef.current = item.text;
    setLanguage(item.language);
    setIPAState(item.ipa || "");
    reset();
  };

  const save = async () => {
    if (saving) return;
    if (textRef.current.length === 0) return;

    setSaving(true);
    try {
      let theLanguage = language;
      if (!theLanguage) {
        const detected = await genLanguage(textRef.current.slice(0, 30));
        setLanguage(detected);
        theLanguage = detected;
      }

      let theIpa = ipa;
      if (theIpa.length === 0 && ipaEnabled) {
        const generated = await genIPA(textRef.current);
        setIPAState(generated);
        theIpa = generated;
      }

      const items = getFromLocalStorage() ?? [];
      const oldIndex = items.findIndex((entry) => entry.text === textRef.current);
      if (oldIndex !== -1) {
        const existing = items[oldIndex];
        if (existing && theIpa && (!existing.ipa || existing.ipa !== theIpa)) {
          existing.ipa = theIpa;
          setIntoLocalStorage(items);
        }
      } else if (theIpa.length === 0) {
        items.push({ text: textRef.current, language: theLanguage ?? "" });
      } else {
        items.push({ text: textRef.current, language: theLanguage ?? "", ipa: theIpa });
      }
      setIntoLocalStorage(items);
    } catch (error) {
      console.error(t("text_speaker.saveFailed"), error);
      setLanguage(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Card variant="bordered" padding="none" className="font-serif">
        <Textarea
          variant="bordered"
          className="min-h-64 text-2xl"
          onChange={handleInputChange}
          ref={textareaRef}
        />

        {ipa.length !== 0 ? (
          <div className="h-18 overflow-auto border-b border-gray-200 px-4 text-gray-600">
            {formatIpaDisplay(ipa)}
          </div>
        ) : (
          <div className="h-18" />
        )}

        <div className="relative flex w-full flex-row flex-wrap items-center justify-center gap-2 p-4">
          {showSpeedAdjust && (
            <div className="absolute -top-4 left-1/2 z-10 flex -translate-x-1/2 -translate-y-full flex-row flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-gray-200 bg-white p-6 shadow-2xl">
              {TTS_SPEED_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  variant="secondary"
                  size="sm"
                  selected={speed === option.value}
                  onClick={letMeSetSpeed(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}

          <IconButton
            size={28}
            onClick={() => void handleSpeak()}
            aria-label={t("common.playAudio")}
            loading={isLoading}
            className={isPlaying ? "bg-gray-200" : undefined}
          >
            {isPlaying ? <Pause /> : <Play />}
          </IconButton>

          <IconButton
            size={28}
            onClick={() => {
              setAutopause((current) => !current);
              stop();
            }}
            aria-label={t("text_speaker.repeatPlayback")}
            title={t("text_speaker.repeatPlayback")}
            className={!autopause ? "bg-gray-200" : undefined}
          >
            {autopause ? <Square /> : <Repeat />}
          </IconButton>

          <IconButton
            size={28}
            onClick={() => setShowSpeedAdjust((current) => !current)}
            aria-label={t("text_speaker.speed")}
            title={t("text_speaker.speed")}
            className={showSpeedAdjust ? "bg-gray-200" : undefined}
          >
            <Gauge />
          </IconButton>

          <IconButton
            size={28}
            onClick={() => void save()}
            aria-label={t("text_speaker.save")}
            title={t("text_speaker.save")}
            loading={saving}
          >
            <Save />
          </IconButton>

          <div className="flex w-full flex-row flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-gray-600">{t("text_speaker.language")}</span>
            {TTS_LANGUAGES.slice(0, 6).map((lang) => (
              <Button
                variant="secondary"
                key={lang.value}
                selected={!customLanguage && selectedLanguage === lang.value}
                onClick={() => {
                  setSelectedLanguage(lang.value);
                  setCustomLanguage("");
                  reset();
                }}
                size="sm"
              >
                {t(lang.key)}
              </Button>
            ))}
            <Input
              variant="bordered"
              size="sm"
              value={customLanguage}
              onChange={(event) => {
                setCustomLanguage(event.target.value);
                setSelectedLanguage("Auto");
                reset();
              }}
              placeholder={t("text_speaker.customLanguage")}
              className="w-auto min-w-[120px]"
            />
          </div>

          <div className="flex w-full flex-row flex-wrap items-center justify-center gap-2">
            <Button
              variant="secondary"
              selected={ipaEnabled}
              onClick={() => setIpaEnabled((current) => !current)}
            >
              {t("text_speaker.generateIPA")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setShowSaveList((current) => !current)}
              selected={showSaveList}
            >
              {t("text_speaker.viewSavedItems")}
            </Button>
          </div>
        </div>
      </Card>

      {showSaveList && (
        <Card variant="flat" padding="sm" className="mt-4 overflow-hidden">
          <SaveList show={showSaveList} handleUse={handleUseItem} />
        </Card>
      )}
    </>
  );
}
