"use client";

import { DictionaryPanel } from "@/components/ui/DictionaryPanel";
import { TextExplainerPanel } from "@/components/ui/TextExplainerPanel";

/**
 * 课程页专属浮层，在学员点击对话行或文章段落中的某个词时打开。
 * 并排渲染 `DictionaryPanel`（查词）和 `TextExplainerPanel`（句子/段落讲解），
 * 让单词及其所在上下文一次性都被讲解 —— 这是文本讲解教学功能的核心。
 *
 * 单一共享遮罩：点击任一面板外部即关闭两者。
 * 窄屏纵向堆叠，宽屏左右并排。
 *
 * （其他页面 —— 图书馆文章、记忆卡片 —— 仍使用独立的 `DictionaryModal`；
 * 此双面板浮层目前仅限课程使用，待功能扩展后再推广。）
 */
export interface LessonExplorerOverlayProps {
  word: string;
  /** 被点击单词所在的句子。 */
  sentenceText: string;
  queryLang: string;
  defLang: string;
  onClose: () => void;
  /** 讲解流的展示 state，由 `useLessonWordExplorer` 持有，使其在面板关闭后仍保留。 */
  explain: {
    markdown: string;
    loading: boolean;
    error: string | null;
    onRegenerate: () => void;
  };
}

export function LessonExplorerOverlay({
  word,
  sentenceText,
  queryLang,
  defLang,
  onClose,
  explain,
}: LessonExplorerOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center gap-4 overflow-y-auto bg-black/30 p-4 pt-[8vh] lg:flex-row lg:items-start lg:justify-center lg:pt-[10vh]"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-md flex-col lg:h-[60vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <DictionaryPanel
          word={word}
          queryLang={queryLang}
          defLang={defLang}
          context={sentenceText}
          onClose={onClose}
        />
      </div>
      <div
        className="flex w-full max-w-md flex-col lg:h-[60vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <TextExplainerPanel
          text={sentenceText}
          markdown={explain.markdown}
          loading={explain.loading}
          error={explain.error}
          onRegenerate={explain.onRegenerate}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
