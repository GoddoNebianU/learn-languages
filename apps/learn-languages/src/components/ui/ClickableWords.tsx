"use client";

import React from "react";

export interface ClickableWordsProps {
  children: React.ReactNode;
  /** 点击单词时触发。word 已剥离标点；context 为整段文本，便于词典取上下文。 */
  onClick: (word: string, context?: string) => void;
}

/**
 * 把文本切成单词，每个词渲染为可点击的 span。
 *
 * - 字符串：按空白符切分，标点自动剥离后再回调
 * - 数组 / React 元素：递归处理子节点（适合 markdown 自定义组件场景）
 *
 * 行为与 hover 样式全局统一，课程文章 / 会话 / 任何需要「点击查词」的场景都应使用此组件。
 *
 * @example
 * <ClickableWords onClick={(w, ctx) => openDictionary(w, ctx)}>
 *   Hello world
 * </ClickableWords>
 */
export function ClickableWords({ children, onClick }: ClickableWordsProps) {
  if (typeof children === "string") {
    return (
      <>
        {children.split(/(\s+)/).map((part, i) => {
          if (!part.trim()) return <span key={i}>{part}</span>;
          const clean = part.replace(/[^\p{L}\p{N}'']/gu, "");
          if (!clean) return <span key={i}>{part}</span>;
          return (
            <span
              key={i}
              onClick={() => onClick(clean, children)}
              className="cursor-pointer rounded px-0.5 transition-colors hover:bg-primary-100 hover:text-primary-600"
            >
              {part}
            </span>
          );
        })}
      </>
    );
  }
  if (Array.isArray(children)) {
    return (
      <>
        {React.Children.map(children, (c, i) => (
          <ClickableWords key={i} onClick={onClick}>
            {c}
          </ClickableWords>
        ))}
      </>
    );
  }
  if (React.isValidElement(children)) {
    const el = children as React.ReactElement<{ children?: React.ReactNode }>;
    if (el.props.children === undefined) return children;
    return React.cloneElement(
      el,
      {},
      <ClickableWords onClick={onClick}>{el.props.children}</ClickableWords>
    );
  }
  return <>{children}</>;
}
