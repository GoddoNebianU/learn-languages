"use client";

import { useEffect, useState, type ReactElement } from "react";
import { DictionaryModal } from "@/components/ui/DictionaryModal";
import { getDictDefLang } from "@/shared/constants/dictionary";

/**
 * 任何渲染可点击文本 + 词典弹窗的页面（课程课时、资源库文章等）共享的查词接线。
 *
 * 封装了之前内联在 LessonViewClient 中的横切关注点：打开的词及其上下文、用户偏好的
 * 释义语言（挂载后从 localStorage 读取）以及弹窗本身。`ClickableWords` 已经是共享
 * 组件——本 hook 把它与共享的 `DictionaryModal` 接起来，使消费方不必重复粘合代码。
 *
 * `queryLang` 是所读文本的语言（页面提供，如课程语言或文章语言，小写）。
 *
 * 用法：
 *   const { onWordClick, dictionaryModal } = useDictionaryLookup(lang);
 *   <ClickableWords onClick={onWordClick}>{text}</ClickableWords>
 *   ...渲染树...
 *   {dictionaryModal}
 */
export function useDictionaryLookup(queryLang: string): {
  onWordClick: (word: string, context?: string) => void;
  dictionaryModal: ReactElement | null;
} {
  const [word, setWord] = useState<string | null>(null);
  const [context, setContext] = useState<string | undefined>(undefined);
  const [defLang, setDefLang] = useState("english");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage 仅挂载后可用
    setDefLang(getDictDefLang());
  }, []);

  const onWordClick = (w: string, ctx?: string) => {
    setWord(w);
    setContext(ctx);
  };

  const close = () => {
    setWord(null);
    setContext(undefined);
  };

  const dictionaryModal = word ? (
    <DictionaryModal
      word={word}
      queryLang={queryLang}
      defLang={defLang}
      context={context}
      onClose={close}
    />
  ) : null;

  return { onWordClick, dictionaryModal };
}
