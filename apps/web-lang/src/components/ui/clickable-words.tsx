/**
 * Split text into clickable word spans (punctuation stripped before the
 * callback).
 *
 * Strings are split on whitespace; arrays and React elements are walked
 * recursively so the component also works inside markdown renderers.
 */
import React from "react";

export interface ClickableWordsProps {
  children: React.ReactNode;
  /** `word` has punctuation stripped; `context` is the whole source text. */
  onClick: (word: string, context?: string) => void;
}

export function ClickableWords({ children, onClick }: ClickableWordsProps) {
  if (typeof children === "string") {
    return (
      <>
        {children.split(/(\s+)/).map((part, index) => {
          if (!part.trim()) return <span key={index}>{part}</span>;
          const clean = part.replace(/[^\p{L}\p{N}'']/gu, "");
          if (!clean) return <span key={index}>{part}</span>;
          return (
            <span
              key={index}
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
        {React.Children.map(children, (child, index) => (
          <ClickableWords key={index} onClick={onClick}>
            {child}
          </ClickableWords>
        ))}
      </>
    );
  }

  if (React.isValidElement(children)) {
    const element = children as React.ReactElement<{ children?: React.ReactNode }>;
    if (element.props.children === undefined) return children;
    return React.cloneElement(
      element,
      {},
      <ClickableWords onClick={onClick}>{element.props.children}</ClickableWords>
    );
  }

  return <>{children}</>;
}
