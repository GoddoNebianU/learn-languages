"use client";

/**
 * GrammarToc — sticky table-of-contents with scroll-spy.
 *
 * Renders the manifest entries grouped by kind (outlines / tables) and
 * highlights the chapter currently in view via IntersectionObserver.
 * Clicking an entry scrolls to that chapter (with navbar offset).
 *
 * Client component — uses browser APIs (IntersectionObserver,
 * scrollIntoView, scroll position). All effects run in useEffect.
 *
 * Note: scroll-spy is chapter-level (per `page.id`), not section-level.
 * The data schema has no section ids, and 23 chapter entries is already
 * a comfortable TOC length — finer granularity would make it unwieldy.
 */

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { GrammarManifestEntry } from "@/lib/grammar/grammar-schema";

interface GrammarTocProps {
  outlines: GrammarManifestEntry[];
  tables: GrammarManifestEntry[];
}

const SCROLL_OFFSET_PX = 80; // navbar height + breathing room

export function GrammarToc({ outlines, tables }: GrammarTocProps) {
  const t = useTranslations("grammar");
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    const ids = [...outlines, ...tables].map((entry) => entry.id);
    if (ids.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Pick the topmost intersecting entry as active — matches user
        // expectation that the active TOC item is what they're reading.
        const intersecting = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (intersecting.length > 0) {
          setActiveId(intersecting[0].target.id);
        }
      },
      {
        rootMargin: `-${SCROLL_OFFSET_PX}px 0px -60% 0px`,
        threshold: 0,
      }
    );

    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [outlines, tables]);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      // Adjust for fixed navbar after the browser settles the scroll.
      window.scrollBy({ top: -SCROLL_OFFSET_PX, behavior: "smooth" });
    }
    // Update hash without jumping — preserves shareability.
    if (typeof history !== "undefined") {
      history.replaceState(null, "", `#${id}`);
    }
  };

  const renderGroup = (title: string, entries: GrammarManifestEntry[]) => (
    <div>
      <h3 className="mb-1 border-b border-gray-200 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      <ul className="space-y-0.5">
        {entries.map((entry) => {
          const isActive = activeId === entry.id;
          return (
            <li key={entry.id}>
              <a
                href={`#${entry.id}`}
                onClick={(e) => handleClick(e, entry.id)}
                className={
                  "block rounded px-2 py-1 text-xs transition-colors " +
                  (isActive
                    ? "bg-primary-100 font-medium text-primary-700"
                    : "text-gray-600 hover:bg-primary-50 hover:text-primary-700")
                }
                title={entry.desc}
              >
                <span className="block leading-snug">{entry.zh}</span>
                <span dir="rtl" className="mt-0.5 block font-ug text-[0.7rem] text-gray-400">
                  {entry.ug}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <nav aria-label={t("toc")} className="space-y-4">
      {renderGroup(t("outlines"), outlines)}
      {renderGroup(t("tables"), tables)}
    </nav>
  );
}
