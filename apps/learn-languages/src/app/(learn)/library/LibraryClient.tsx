"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Calendar, ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/design-system/badge";
import { Card } from "@/design-system/card";
import { VStack, HStack } from "@/design-system/stack";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ArticleSummary } from "@/modules/library/article-schema";

interface LibraryClientProps {
  articles: ArticleSummary[];
  languages: string[];
}

function ArticleCard({ article }: { article: ArticleSummary }) {
  const router = useRouter();

  return (
    <Card
      variant="bordered"
      padding="md"
      clickable
      onClick={() => router.push(`/library/${article.slug}`)}
      className="flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500">
          <BookOpen size={20} />
        </div>
        {article.hasIllustration && <ImageIcon size={16} className="text-gray-400" />}
      </div>

      <h3 className="line-clamp-2 font-semibold text-gray-900" dir="auto">
        {article.title}
      </h3>

      <p className="line-clamp-3 flex-1 text-sm text-gray-500" dir="auto">
        {article.excerpt}
      </p>

      <HStack gap={2} wrap align="center">
        {article.language && <Badge variant="info">{article.language}</Badge>}
        {article.topic && <Badge variant="neutral">{article.topic}</Badge>}
        {article.createdAt && (
          <HStack gap={1} align="center" className="text-xs text-gray-400">
            <Calendar size={12} />
            <time>{article.createdAt}</time>
          </HStack>
        )}
      </HStack>
    </Card>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
        active ? "bg-primary-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      {children}
    </button>
  );
}

export function LibraryClient({ articles, languages }: LibraryClientProps) {
  const t = useTranslations("library");
  const [activeLang, setActiveLang] = useState<string>("");

  const filtered = activeLang ? articles.filter((a) => a.language === activeLang) : articles;

  return (
    <VStack gap={4} align="stretch">
      <PageHeader title={t("title")} subtitle={t("description")} />

      {languages.length > 0 && (
        <HStack gap={2} align="center" wrap>
          <TabButton active={activeLang === ""} onClick={() => setActiveLang("")}>
            {t("allLanguages")}
          </TabButton>
          {languages.map((lang) => (
            <TabButton key={lang} active={activeLang === lang} onClick={() => setActiveLang(lang)}>
              {lang}
            </TabButton>
          ))}
        </HStack>
      )}

      {filtered.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <BookOpen size={24} className="text-gray-400" />
          </div>
          <p className="text-sm">{t("empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      )}
    </VStack>
  );
}
