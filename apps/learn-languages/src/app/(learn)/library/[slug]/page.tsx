import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { getArticle } from "@/modules/library/library-data";
import { ArticleClient } from "./ArticleClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  return { title: article ? `${article.title} | Learn Languages` : "Library" };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const article = getArticle(slug);
  if (!article) redirect("/library");

  const t = await getTranslations("library");
  const userId = await getCurrentUserId();

  return (
    <>
      <div className="mb-4">
        <Link
          href="/library"
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-primary-500"
        >
          <ChevronLeft size={16} />
          {t("backToList")}
        </Link>
      </div>
      <ArticleClient article={article} isLoggedIn={!!userId} />
    </>
  );
}
