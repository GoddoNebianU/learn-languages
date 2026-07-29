"use client";
/* ==========================================================================
 * SearchBox.tsx — 全文搜索
 * 输入防抖；结果按科目分组；命中片段高亮；点击跳转。
 * 迁移自 legacy/js/search.js。单条结果渲染见 SearchResultItem.tsx。
 *
 * i18n：跳转目标 / 占位符 / 空态文案均走 messages.search；链接带 locale 前缀。
 * ========================================================================== */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Popover, PopoverAnchor, PopoverContent } from "@goddonebianu/design-system/popover";
import { Search, X } from "lucide-react";
import { SYLLABUS } from "../data/syllabus";
import { withLocale } from "../config/i18n";
import type { Chapter, Subject } from "../data/types";
import { SearchResultItem, escapeHtml } from "./SearchResultItem";

/** 单章节的搜索原料（subject/chapter 元数据 + 原始 md 正文） */
export interface ChapterSearchEntry {
  subject: Subject;
  chapter: Chapter;
  md: string;
}

interface IndexEntry {
  subject: Subject;
  chapter: Chapter;
  plain: string;
}

interface Hit extends IndexEntry {
  inTitle: boolean;
  snippet: string;
}

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[#>\-*|+\s]+/gm, "")
    .replace(/[*_~]/g, "")
    .replace(/\n{2,}/g, "\n");
}

function snippet(plain: string, query: string, len = 60): string {
  const lower = plain.toLowerCase();
  const at = lower.indexOf(query.toLowerCase());
  if (at < 0) return "";
  const start = Math.max(0, at - len);
  const end = Math.min(plain.length, at + query.length + len);
  let s = plain.slice(start, end).replace(/\n/g, " ").trim();
  if (start > 0) s = "…" + s;
  if (end < plain.length) s = s + "…";
  return s;
}

interface SearchBoxProps {
  chaptersIndex: ChapterSearchEntry[];
}

export function SearchBox({ chaptersIndex }: SearchBoxProps) {
  const locale = useLocale();
  const t = useTranslations("search");
  const [value, setValue] = useState("");
  const [building, setBuilding] = useState(false);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);
  const router = useRouter();

  // chaptersIndex 为 prop，每次都拿到同一份；stripMarkdown 是纯函数，
  // 直接计算即可（React Compiler 自动 memoize）。
  const index: IndexEntry[] = chaptersIndex.map(({ subject, chapter, md }) => ({
    subject,
    chapter,
    plain: stripMarkdown(md),
  }));

  const runSearch = (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) {
      setHits(null);
      setOpen(false);
      return;
    }
    setBuilding(true);
    setOpen(true);
    const q = query.toLowerCase();
    const found: Hit[] = [];
    for (const entry of index) {
      const inTitle = entry.chapter.title.toLowerCase().includes(q);
      const at = entry.plain.toLowerCase().indexOf(q);
      if (inTitle || at >= 0) {
        found.push({ ...entry, inTitle, snippet: snippet(entry.plain, query) });
      }
    }
    setBuilding(false);
    setHits(found);
  };

  const onChange = (v: string) => {
    setValue(v);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (!v) {
      setHits(null);
      setOpen(false);
      return;
    }
    debounceRef.current = window.setTimeout(() => runSearch(v), 200);
  };

  // 外部点击关闭由 Popover 接管；此处仅保留键盘快捷键。
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "/" && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const go = (subjectId: string, chapterId: string) => {
    router.push(withLocale(locale, `/${subjectId}/${chapterId}`));
    setOpen(false);
    setValue("");
    setHits(null);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={`search ${value ? "is-active" : ""}`}>
          <Input
            ref={inputRef}
            variant="search"
            leftIcon={<Search size={16} />}
            className="search__input"
            type="text"
            placeholder={t("placeholder")}
            autoComplete="off"
            spellCheck={false}
            aria-label={t("aria")}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => {
              if (value.trim()) runSearch(value);
            }}
          />
          {value && (
            <IconButton
              icon={<X size={14} />}
              tone="muted"
              shape="round"
              aria-label={t("clearAria")}
              className="search__clear"
              onClick={() => {
                setValue("");
                setHits(null);
                setOpen(false);
                inputRef.current?.focus();
              }}
            />
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent align="start" sideOffset={4} className="w-80 max-w-[420px] p-0">
        <div className="search__results is-open" role="listbox">
          {building && <div className="search__empty">{t("indexing")}</div>}
          {!building && hits && hits.length === 0 && (
            <div
              className="search__empty"
              dangerouslySetInnerHTML={{
                __html: t("noMatch", { query: escapeHtml(value.trim()) }),
              }}
            />
          )}
          {!building &&
            hits &&
            hits.length > 0 &&
            SYLLABUS.map((subj) => {
              const group = hits.filter((h) => h.subject.id === subj.id);
              if (!group.length) return null;
              return (
                <div key={subj.id}>
                  <div className="search__group-label">
                    {t("groupCount", { name: subj.name, count: group.length })}
                  </div>
                  {group.map((h) => (
                    <SearchResultItem
                      key={`${h.subject.id}-${h.chapter.id}`}
                      title={h.chapter.title}
                      snippet={h.snippet}
                      query={value.trim()}
                      href={withLocale(locale, `/${h.subject.id}/${h.chapter.id}`)}
                      onSelect={() => go(h.subject.id, h.chapter.id)}
                    />
                  ))}
                </div>
              );
            })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
