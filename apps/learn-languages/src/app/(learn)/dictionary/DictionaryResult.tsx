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
 * 词典查询结果主体的共享渲染：标准形态标题（+ TTS）、变形注释和词条列表。
 *
 * 合并了原先在 NormalMode 和 ReadingMode 中近乎相同的 JSX。
 * 本组件自己持有音频播放器和 auth-toast 接线，调用方不必重复这些 hook 调用 ——
 * 只需提供结果数据、点词处理函数，以及可选的 `actions` 插槽（用于标题行右侧按钮：
 * 加入卡组、重新查询、删除等）。
 *
 * 外层 `<Card>` / 页面外壳留在调用方；本组件只渲染内部内容。
 */
interface DictionaryResultProps {
  result: TSharedItem;
  isLoggedIn?: boolean;
  onClickWord: (word: string, context?: string) => void;
  /** 可选的标题行右侧操作。 */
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
              onError={(err) => handleError(err, t("unexpectedError"))}
              onClickWord={onClickWord}
            />
          </div>
        ))}
      </div>
    </>
  );
}
