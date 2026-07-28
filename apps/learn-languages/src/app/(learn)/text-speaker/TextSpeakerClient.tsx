"use client";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { IMAGES } from "@/config/images";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAuthToast } from "@/hooks/useAuthToast";
import { TextSpeakerArraySchema, TextSpeakerItemSchema } from "@/lib/interfaces";
import { ChangeEvent, useEffect, useRef, useState } from "react";
import z from "zod";
import { SaveList } from "./SaveList";

import { useTranslations } from "next-intl";
import { getLocalStorageOperator } from "@/lib/browser/localStorageOperators";
import { genIPA, genLanguage } from "@/modules/translator/translator-action";
import { authClient } from "@/lib/auth/auth-client";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";
import { formatIpaDisplay } from "@/utils/string";
const TTS_LANGUAGES = [
  { value: "Auto", label: "auto", key: "languages.auto" },
  { value: "Chinese", label: "chinese", key: "languages.chinese" },
  { value: "English", label: "english", key: "languages.english" },
  { value: "Japanese", label: "japanese", key: "languages.japanese" },
  { value: "Korean", label: "korean", key: "languages.korean" },
  { value: "French", label: "french", key: "languages.french" },
  { value: "German", label: "german", key: "languages.german" },
  { value: "Italian", label: "italian", key: "languages.italian" },
  { value: "Spanish", label: "spanish", key: "languages.spanish" },
  { value: "Portuguese", label: "portuguese", key: "languages.portuguese" },
  { value: "Russian", label: "russian", key: "languages.russian" },
] as const;

export function TextSpeakerClient() {
  const t = useTranslations("text_speaker");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showSpeedAdjust, setShowSpeedAdjust] = useState(false);
  const [showSaveList, setShowSaveList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ipaEnabled, setIPAEnabled] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autopause, setAutopause] = useState(true);
  const textRef = useRef("");
  const [language, setLanguage] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<string>("Auto");
  const [customLanguage, setCustomLanguage] = useState<string>("");
  const [ipa, setIPA] = useState<string>("");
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

  const { data: session } = authClient.useSession();
  const noSignup = !useCapabilityStore((s: CapabilityState) => s.has("signup"));
  const isLoggedIn = noSignup || !!session?.user?.id;

  const { get: getFromLocalStorage, set: setIntoLocalStorage } = getLocalStorageOperator<
    typeof TextSpeakerArraySchema
  >("text-speaker", TextSpeakerArraySchema);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (!autopause) {
        void replay();
      }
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
        const result = await genIPA(textRef.current);
        setIPA(result);
      } catch (e) {
        console.error(t("ipaGenerationFailed"), e);
        setIPA("");
      }
    }

    try {
      await speak(textRef.current);
    } catch (e) {
      console.error(t("audioPlaybackFailed"), e);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    textRef.current = e.target.value.trim();
    setLanguage(null);
    setSelectedLanguage("Auto");
    setCustomLanguage("");
    setIPA("");
    reset();
  };

  const letMeSetSpeed = (new_speed: number) => {
    return () => {
      setSpeed(new_speed);
      applySpeed(new_speed);
      stop();
    };
  };

  const handleUseItem = (item: z.infer<typeof TextSpeakerItemSchema>) => {
    if (textareaRef.current) textareaRef.current.value = item.text;
    textRef.current = item.text;
    setLanguage(item.language);
    setIPA(item.ipa || "");
    reset();
  };

  const save = async () => {
    if (saving) return;
    if (textRef.current.length === 0) return;

    setSaving(true);

    try {
      let theLanguage = language;
      if (!theLanguage) {
        const tmp_language = await genLanguage(textRef.current.slice(0, 30));
        setLanguage(tmp_language);
        theLanguage = tmp_language;
      }

      let theIPA = ipa;
      if (ipa.length === 0 && ipaEnabled) {
        const tmp_ipa = await genIPA(textRef.current);
        setIPA(tmp_ipa);
        theIPA = tmp_ipa;
      }

      const save = getFromLocalStorage() ?? [];
      const oldIndex = save.findIndex((v) => v.text === textRef.current);
      if (oldIndex !== -1) {
        const oldItem = save[oldIndex];
        if (theIPA) {
          if (!oldItem.ipa || oldItem.ipa !== theIPA) {
            oldItem.ipa = theIPA;
            setIntoLocalStorage(save);
          }
        }
      } else if (theIPA.length === 0) {
        save.push({
          text: textRef.current,
          language: theLanguage as string,
        });
      } else {
        save.push({
          text: textRef.current,
          language: theLanguage as string,
          ipa: theIPA,
        });
      }
      setIntoLocalStorage(save);
    } catch (e) {
      console.error(t("saveFailed"), e);
      setLanguage(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* 文本输入区域 */}
      <Card variant="bordered" padding="none" className="font-serif">
        {/* 文本输入框 */}
        <Textarea
          variant="bordered"
          className="min-h-64 text-2xl"
          onChange={handleInputChange}
          ref={textareaRef}
        />
        {/* IPA 显示区域 */}
        {(ipa.length !== 0 && (
          <div className="h-18 overflow-auto border-b border-gray-200 px-4 text-gray-600">
            {formatIpaDisplay(ipa)}
          </div>
        )) || <div className="h-18"></div>}

        {/* 控制按钮区域 */}
        <div className="relative flex w-full flex-row flex-wrap items-center justify-center gap-2 p-4">
          {/* 速度调节面板 */}
          {showSpeedAdjust && (
            <div className="absolute -top-4 left-1/2 z-10 flex -translate-x-1/2 -translate-y-full flex-row flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-gray-200 bg-white p-6 shadow-2xl">
              <IconButton
                size={28}
                onClick={letMeSetSpeed(0.5)}
                iconSrc={IMAGES.speed_0_5x}
                iconAlt="0.5x"
                className={speed === 0.5 ? "bg-gray-200" : ""}
              ></IconButton>
              <IconButton
                size={28}
                onClick={letMeSetSpeed(0.7)}
                iconSrc={IMAGES.speed_0_7x}
                iconAlt="0.7x"
                className={speed === 0.7 ? "bg-gray-200" : ""}
              ></IconButton>
              <IconButton
                size={28}
                onClick={letMeSetSpeed(1)}
                iconSrc={IMAGES.speed_1x}
                iconAlt="1x"
                className={speed === 1 ? "bg-gray-200" : ""}
              ></IconButton>
              <IconButton
                size={28}
                onClick={letMeSetSpeed(1.2)}
                iconSrc={IMAGES.speed_1_2_x}
                iconAlt="1.2x"
                className={speed === 1.2 ? "bg-gray-200" : ""}
              ></IconButton>
              <IconButton
                size={28}
                onClick={letMeSetSpeed(1.5)}
                iconSrc={IMAGES.speed_1_5x}
                iconAlt="1.5x"
                className={speed === 1.5 ? "bg-gray-200" : ""}
              ></IconButton>
            </div>
          )}
          {/* 播放/暂停按钮 */}
          <IconButton
            size={28}
            onClick={handleSpeak}
            iconSrc={!isPlaying ? IMAGES.play_arrow : IMAGES.pause}
            iconAlt="playorpause"
            className={`${isLoading ? "bg-gray-200" : ""}`}
          ></IconButton>
          {/* 自动暂停按钮 */}
          <IconButton
            size={28}
            onClick={() => {
              setAutopause(!autopause);
              stop();
            }}
            iconSrc={autopause ? IMAGES.autoplay : IMAGES.autopause}
            iconAlt="autoplayorpause"
          ></IconButton>
          {/* 速度调节按钮 */}
          <IconButton
            size={28}
            onClick={() => setShowSpeedAdjust(!showSpeedAdjust)}
            iconSrc={IMAGES.speed}
            iconAlt="speed"
            className={`${showSpeedAdjust ? "bg-gray-200" : ""}`}
          ></IconButton>
          {/* 保存按钮 */}
          <IconButton
            size={28}
            onClick={save}
            iconSrc={IMAGES.save}
            iconAlt="save"
            className={`${saving ? "bg-gray-200" : ""}`}
          ></IconButton>
          {/* 语言选择器 */}
          <div className="flex w-full flex-row flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-gray-600">{t("language")}</span>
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
              onChange={(e) => {
                setCustomLanguage(e.target.value);
                setSelectedLanguage("Auto");
                reset();
              }}
              placeholder={t("customLanguage")}
              className="w-auto min-w-[120px]"
            />
          </div>
          {/* 功能开关按钮 */}
          <div className="flex w-full flex-row flex-wrap items-center justify-center gap-2">
            <Button
              variant="secondary"
              selected={ipaEnabled}
              onClick={() => setIPAEnabled(!ipaEnabled)}
            >
              {t("generateIPA")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowSaveList(!showSaveList);
              }}
              selected={showSaveList}
            >
              {t("viewSavedItems")}
            </Button>
          </div>
        </div>
      </Card>
      {/* 保存列表 */}
      {showSaveList && (
        <Card variant="flat" padding="sm" className="mt-4 overflow-hidden">
          <SaveList show={showSaveList} handleUse={handleUseItem}></SaveList>
        </Card>
      )}
    </>
  );
}
