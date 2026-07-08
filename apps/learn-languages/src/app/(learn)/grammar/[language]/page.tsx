"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/design-system/card";
import { VStack } from "@/design-system/stack";
import { Skeleton } from "@/design-system/skeleton";
import { IconButton } from "@/design-system/icon-button";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/utils/cn";
import { GrammarContent } from "../GrammarContent";
import type { GrammarFileData, GrammarFileIndex } from "../grammar-types";
import { grammarOptions, type GrammarLanguage } from "../grammar-options";

interface LoadedSection extends GrammarFileData {
  fileId: string;
}

function TocItem({
  fileTitle,
  sectionId,
  sectionTitle,
  isActive,
  indent,
  onClick,
}: {
  fileTitle?: string;
  sectionId: string;
  sectionTitle: string;
  isActive: boolean;
  indent: boolean;
  onClick: (id: string) => void;
}) {
  return (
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
  );
}

export default function GrammarLanguagePage() {
  const t = useTranslations("grammar");
  const locale = useLocale();
  const router = useRouter();
  const params = useParams();
  const language = params.language as string;
  const localePrefix = locale === "zh-CN" ? "/zh" : "";

  const option = grammarOptions.find((o) => o.value === language);
  const isAvailable = option?.available ?? false;

  const [loadedSections, setLoadedSections] = useState<LoadedSection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [tocOpen, setTocOpen] = useState(true);

  const handleBack = useCallback(() => {
    router.push("/grammar");
  }, [router]);

  useEffect(() => {
    if (!isAvailable) return;
    let cancelled = false;

    async function loadAll() {
      setLoading(true);
      setError(null);
      setLoadedSections([]);
      try {
        const lang = language as GrammarLanguage;
        const indexRes = await fetch(`/grammar/${lang}${localePrefix}/index.json`);
        if (!indexRes.ok) throw new Error("Failed to load grammar index");
        const index: GrammarFileIndex[] = await indexRes.json();

        const filePromises = index.map(async (item) => {
          const fileRes = await fetch(`/grammar/${lang}${localePrefix}/${item.file}`);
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
  }, [language, localePrefix, isAvailable]);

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

  // Unavailable or unknown language
  if (!isAvailable) {
    return (
      <>
        <div className="mb-4 flex justify-start">
          <IconButton onClick={handleBack} aria-label={t("backToLanguages")}>
            <ChevronLeft size={20} />
          </IconButton>
        </div>
        <PageHeader title={t("title")} />
        <Card variant="bordered" padding="md">
          <p className="text-gray-500">{t("comingSoon")}</p>
        </Card>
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
                      <li key={section.id}>
                        <TocItem
                          fileTitle={file.title}
                          sectionId={section.id}
                          sectionTitle={section.title}
                          isActive={activeId === section.id}
                          indent
                          onClick={scrollToSection}
                        />
                      </li>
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
                <GrammarContent blocks={section.blocks} />
              </section>
            ))}
          </Card>
        ))}
      </VStack>
    </>
  );
}
