"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Calendar, ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { VStack, HStack } from "@goddonebianu/design-system/stack";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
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

export function LibraryClient({ articles, languages }: LibraryClientProps) {
  const t = useTranslations("library");
  const [activeLang, setActiveLang] = useState<string>("");

  const filtered = activeLang ? articles.filter((a) => a.language === activeLang) : articles;

  return (
    <VStack gap={4} align="stretch">
      <PageHeader title={t("title")} subtitle={t("description")} />

      {languages.length > 0 && (
        <HStack gap={2} align="center" wrap>
          <Button
            variant={activeLang === "" ? "default" : "secondary"}
            size="sm"
            onClick={() => setActiveLang("")}
          >
            {t("allLanguages")}
          </Button>
          {languages.map((lang) => (
            <Button
              key={lang}
              variant={activeLang === lang ? "default" : "secondary"}
              size="sm"
              onClick={() => setActiveLang(lang)}
            >
              {lang}
            </Button>
          ))}
        </HStack>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<BookOpen size={24} className="text-gray-400" />} title={t("empty")} />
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
