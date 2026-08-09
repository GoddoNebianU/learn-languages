"use client";

import { useEffect, useState, type ReactElement } from "react";
import { LessonExplorerOverlay } from "./LessonExplorerOverlay";
import { getDictDefLang } from "@/shared/constants/dictionary";
import { useExplainStream } from "@/hooks/useExplainStream";

/**
 * 课程页「点词探索」接线：学员点击某个词时，打开 `LessonExplorerOverlay`，
 * 同时展示词典查询（针对该词）和文本讲解（针对该词所在的句子）。
 *
 * 讲解流放在这里（而非 `TextExplainerPanel`），使其能在面板关闭/重开时存续：
 * 关闭浮层只是把它隐藏（`setWord(null)`），而 SSE 流在后台继续运行，
 * 完成后在服务端缓存。重新打开同一句子会显示已累积的 markdown 而无需重启。
 */
export function useLessonWordExplorer(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  explorerModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [sentenceText, setSentenceText] = useState<string>("");
  const [defLang, setDefLang] = useState("english");
  const explain = useExplainStream();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only available post-mount
    setDefLang(getDictDefLang());
  }, []);

  useEffect(() => {
    if (sentenceText) {
      explain.start({ text: sentenceText, queryLang, definitionLang: defLang });
    }
  }, [sentenceText, queryLang, defLang]);

  const onWordClick = (w: string, ctx?: string) => {
    setWord(w);
    setSentenceText(ctx ?? w);
  };

  const close = () => {
    setWord(null);
  };

  const explorerModal = word ? (
    <LessonExplorerOverlay
      word={word}
      sentenceText={sentenceText}
      queryLang={queryLang}
      defLang={defLang}
      onClose={close}
      explain={{
        markdown: explain.markdown,
        loading: explain.loading,
        error: explain.error,
        onRegenerate: () =>
          explain.start({ text: sentenceText, queryLang, definitionLang: defLang }, true),
      }}
    />
  ) : null;

  return { onWordClick, explorerModal };
}
