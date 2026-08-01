import type { Metadata } from "next";
import { getAllArticles, getArticleLanguages } from "@/modules/library/library-data";
import { LibraryClient } from "./LibraryClient";

export const metadata: Metadata = {
  title: "Library | Learn Languages",
  description: "Read articles with audio narration.",
};

export default async function LibraryPage() {
  const articles = getAllArticles();
  const languages = getArticleLanguages();

  return <LibraryClient articles={articles} languages={languages} />;
}
