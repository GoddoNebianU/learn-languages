"use client";
/* ==========================================================================
 * SearchBox.tsx — 全文搜索
 * 输入防抖；结果按科目分组；命中片段高亮；点击跳转。
 * 迁移自 legacy/js/search.js。单条结果渲染见 SearchResultItem.tsx。
 *
 * react-router-dom → next：useNavigate → useRouter（push）。
 *
 * 数据来源变化（与 chapters.ts 一致）：
 *   原本首次搜索时调用 getChapterMarkdown(chapter.file) 取章节 md，但
 *   chapters.ts 现在是 server-only（fs 读取），client 不能直接 import。
 *   改为：AppShell 在构建期把全部章节 md 通过 layout 注入本组件 props
 *   （chaptersIndex: ChapterSearchEntry[]）。索引仍按需 stripMarkdown 构建。
 * ========================================================================== */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SYLLABUS } from '../data/syllabus';
import type { Chapter, Subject } from '../data/types';
import { SearchResultItem, escapeHtml } from './SearchResultItem';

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
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[#>\-*|+\s]+/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\n{2,}/g, '\n');
}

function snippet(plain: string, query: string, len = 60): string {
  const lower = plain.toLowerCase();
  const at = lower.indexOf(query.toLowerCase());
  if (at < 0) return '';
  const start = Math.max(0, at - len);
  const end = Math.min(plain.length, at + query.length + len);
  let s = plain.slice(start, end).replace(/\n/g, ' ').trim();
  if (start > 0) s = '…' + s;
  if (end < plain.length) s = s + '…';
  return s;
}

interface SearchBoxProps {
  chaptersIndex: ChapterSearchEntry[];
}

export function SearchBox({ chaptersIndex }: SearchBoxProps) {
  const [value, setValue] = useState('');
  const [building, setBuilding] = useState(false);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<number | null>(null);
  const router = useRouter();

  // chaptersIndex 为 prop，每次都拿到同一份；stripMarkdown 是纯函数，
  // 用 useMemo 缓存避免每次搜索都重建索引。
  const index = useMemo<IndexEntry[]>(
    () =>
      chaptersIndex.map(({ subject, chapter, md }) => ({
        subject,
        chapter,
        plain: stripMarkdown(md),
      })),
    [chaptersIndex],
  );

  const runSearch = useCallback(
    (rawQuery: string) => {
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
    },
    [index],
  );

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

  // 点击外部关闭 + 快捷键
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setOpen(false);
      }
    }
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const go = (subjectId: string, chapterId: string) => {
    router.push(`/${subjectId}/${chapterId}`);
    setOpen(false);
    setValue('');
    setHits(null);
  };

  return (
    <div className={`search ${value ? 'is-active' : ''}`} ref={boxRef}>
      <span className="search__icon">⌕</span>
      <input
        ref={inputRef}
        className="search__input"
        type="text"
        placeholder="搜索章节或知识点…（按 / 聚焦）"
        autoComplete="off"
        spellCheck={false}
        aria-label="全文搜索"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          if (value.trim()) runSearch(value);
        }}
      />
      {value && (
        <button
          type="button"
          className="search__clear"
          aria-label="清除搜索"
          onClick={() => {
            setValue('');
            setHits(null);
            setOpen(false);
            inputRef.current?.focus();
          }}
        >
          ✕
        </button>
      )}
      {open && (
        <div className="search__results is-open" role="listbox">
          {building && <div className="search__empty">正在建立索引…</div>}
          {!building && hits && hits.length === 0 && (
            <div className="search__empty">
              未找到包含「{escapeHtml(value.trim())}」的章节
            </div>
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
                    {subj.name}（{group.length}）
                  </div>
                  {group.map((h) => (
                    <SearchResultItem
                      key={`${h.subject.id}-${h.chapter.id}`}
                      title={h.chapter.title}
                      snippet={h.snippet}
                      query={value.trim()}
                      href={`/${h.subject.id}/${h.chapter.id}`}
                      onSelect={() => go(h.subject.id, h.chapter.id)}
                    />
                  ))}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
