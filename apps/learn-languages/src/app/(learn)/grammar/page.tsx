"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations, useLocale } from "next-intl";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/design-system/card";
import { VStack } from "@/design-system/stack";
import { Skeleton } from "@/design-system/skeleton";
import { IconButton } from "@/design-system/icon-button";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/utils/cn";

interface Section {
  id: string;
  title: string;
  content: string;
}

interface GrammarFileIndex {
  id: string;
  title: string;
  file: string;
}

interface GrammarFileData {
  title: string;
  sections: Section[];
}

interface LoadedSection extends GrammarFileData {
  fileId: string;
}

type GrammarLanguage = "uyghur" | "english" | "japanese" | "esperanto";

const grammarOptions: {
  value: GrammarLanguage;
  label: string;
  color: string;
  available: boolean;
}[] = [
  { value: "uyghur", label: "ئۇيغۇر", color: "#3c988d", available: true },
  { value: "english", label: "ABC", color: "#578aad", available: false },
  { value: "japanese", label: "あいうえお", color: "#a56068", available: false },
  { value: "esperanto", label: "ABCĜĤ", color: "#dd7486", available: false },
];

function TocItem({
  fileId,
  fileTitle,
  sectionId,
  sectionTitle,
  isActive,
  indent,
  onClick,
}: {
  fileId?: string;
  fileTitle?: string;
  sectionId: string;
  sectionTitle: string;
  isActive: boolean;
  indent: boolean;
  onClick: (id: string) => void;
}) {
  return (
    <li>
      <a
        href={`#${sectionId}`}
        onClick={(e) => {
          e.preventDefault();
          onClick(sectionId);
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            window.scrollBy(0, -80);
          }
        }}
        className={cn(
          "block rounded px-2 py-1 text-sm transition-colors hover:bg-primary-50 hover:text-primary-700",
          indent ? "pl-6" : "font-semibold",
          isActive ? "bg-primary-100 text-primary-700" : "text-gray-600"
        )}
        title={fileTitle}
      >
        {sectionTitle}
      </a>
    </li>
  );
}

export default function GrammarPage() {
  const t = useTranslations("grammar");
  const locale = useLocale();
  const localePrefix = locale === "zh-CN" ? "/zh" : "";
  const [chosenLanguage, setChosenLanguage] = useState<GrammarLanguage | null>(null);
  const [loadedSections, setLoadedSections] = useState<LoadedSection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [tocOpen, setTocOpen] = useState(true);

  useEffect(() => {
    if (!chosenLanguage) return;
    let cancelled = false;

    async function loadAll() {
      setLoading(true);
      setError(null);
      setLoadedSections([]);
      try {
        const indexRes = await fetch(`/grammar${localePrefix}/index.json`);
        if (!indexRes.ok) throw new Error("Failed to load grammar index");
        const index: GrammarFileIndex[] = await indexRes.json();

        const filePromises = index.map(async (item) => {
          const fileRes = await fetch(`/grammar${localePrefix}/${item.file}`);
          if (!fileRes.ok) throw new Error(`Failed to load ${item.file}`);
          const data: GrammarFileData = await fileRes.json();
          return { ...data, fileId: item.id };
        });

        const allData = await Promise.all(filePromises);
        if (!cancelled) {
          setLoadedSections(allData);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load grammar content");
          setLoading(false);
        }
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [chosenLanguage, localePrefix]);

  useEffect(() => {
    if (loadedSections.length === 0) return;
    const sectionIds = loadedSections.flatMap((file) => file.sections).map((s) => s.id);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: "-80px 0px -60% 0px", threshold: 0 }
    );
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [loadedSections]);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.scrollBy(0, -80);
    }
  }, []);

  const handleBack = useCallback(() => {
    setChosenLanguage(null);
    setLoadedSections([]);
    setLoading(false);
    setError(null);
  }, []);

  // Language selection screen
  if (!chosenLanguage) {
    return (
      <>
        <PageHeader title={t("chooseLanguage")} subtitle={t("chooseLanguageHint")} />
        <div className="grid grid-cols-2 gap-4">
          {grammarOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => option.available && setChosenLanguage(option.value)}
              disabled={!option.available}
              className={cn(
                "group rounded-lg border border-gray-200 bg-white p-4 text-center transition-all sm:border-2 sm:p-6",
                option.available
                  ? "cursor-pointer hover:border-primary-300 hover:shadow-md"
                  : "cursor-not-allowed opacity-60"
              )}
            >
              <span
                className="mb-2 block text-3xl font-bold sm:text-4xl"
                style={{ color: option.color }}
              >
                {option.label}
              </span>
              <span className="text-sm text-gray-600 sm:text-base">{t(option.value)}</span>
              {!option.available && (
                <span className="mt-2 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500">
                  {t("comingSoon")}
                </span>
              )}
            </button>
          ))}
        </div>
      </>
    );
  }

  // Loading state
  if (loading) {
    return (
      <>
        <div className="mb-4 flex justify-start">
          <IconButton onClick={handleBack} aria-label={t("backToLanguages")}>
            <ChevronLeft size={20} />
          </IconButton>
        </div>
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
        <VStack gap={4}>
          <Skeleton className="h-8 w-64 rounded" />
          <Skeleton className="h-32 w-full rounded-md" />
          <Skeleton className="h-32 w-full rounded-md" />
          <Skeleton className="h-48 w-full rounded-md" />
        </VStack>
      </>
    );
  }

  // Error state
  if (error) {
    return (
      <>
        <div className="mb-4 flex justify-start">
          <IconButton onClick={handleBack} aria-label={t("backToLanguages")}>
            <ChevronLeft size={20} />
          </IconButton>
        </div>
        <PageHeader title={t("title")} />
        <Card variant="bordered" padding="md">
          <p className="text-red-600">{t("loadError")}</p>
        </Card>
      </>
    );
  }

  // Grammar content
  return (
    <>
      <div className="mb-4 flex justify-start">
        <IconButton onClick={handleBack} aria-label={t("backToLanguages")}>
          <ChevronLeft size={20} />
        </IconButton>
      </div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <Card variant="bordered" padding="md" className="mb-8">
        <button
          onClick={() => setTocOpen(!tocOpen)}
          className="flex w-full items-center justify-between text-left"
        >
          <h2 className="text-lg font-semibold text-gray-800">{t("toc")}</h2>
          <span className="text-sm text-gray-400">{tocOpen ? "▾" : "▸"}</span>
        </button>
        {tocOpen && (
          <nav className="mt-4">
            <ul className="space-y-1">
              {loadedSections.map((file) => (
                <li key={file.fileId}>
                  <TocItem
                    sectionId={file.fileId}
                    sectionTitle={file.title}
                    isActive={activeId === file.fileId}
                    indent={false}
                    onClick={scrollToSection}
                  />
                  <ul className="mt-1 space-y-0.5">
                    {file.sections.map((section) => (
                      <TocItem
                        key={section.id}
                        fileTitle={file.title}
                        sectionId={section.id}
                        sectionTitle={section.title}
                        isActive={activeId === section.id}
                        indent
                        onClick={scrollToSection}
                      />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </Card>

      <VStack gap={8}>
        {loadedSections.map((file) => (
          <Card key={file.fileId} variant="bordered" padding="lg" id={file.fileId}>
            <h2 className="mb-6 border-b pb-3 text-2xl font-bold text-gray-800 border-gray-200">
              {file.title}
            </h2>
            {file.sections.map((section) => (
              <section key={section.id} id={section.id} className="mb-6 scroll-mt-20 last:mb-0">
                <h3 className="mb-3 text-xl font-semibold text-gray-700">{section.title}</h3>
                <div
                  className="prose prose-gray max-w-none text-gray-700 leading-relaxed
                    [&_p]:mb-3
                    [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-gray-700
                    [&_table]:w-full [&_table]:border-collapse [&_table]:mb-4
                    [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold
                    [&_td]:border [&_td]:border-gray-300 [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm
                    [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ul]:space-y-1
                    [&_li]:text-gray-700
                    [&_strong]:font-semibold [&_strong]:text-gray-800
                    [&_em]:italic
                    [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono
                    [&_[dir=rtl]]:text-right
                  "
                  dangerouslySetInnerHTML={{ __html: section.content }}
                />
              </section>
            ))}
          </Card>
        ))}
      </VStack>
    </>
  );
}
