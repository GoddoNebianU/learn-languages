import type { MetadataRoute } from "next";
import { getUyghurManifest } from "@/lib/grammar/grammar-data";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://lang.lernu.cc";

/**
 * Per-chapter routes under /grammar/uyghur/[chapter] — generated from
 * the manifest so new chapters automatically appear in the sitemap.
 */
const GRAMMAR_CHAPTER_ROUTES = (() => {
  const manifest = getUyghurManifest();
  return [...manifest.outlines, ...manifest.tables].map((entry) => ({
    path: `/grammar/uyghur/${entry.id}`,
    priority: 0.6,
    changeFrequency: "monthly" as const,
  }));
})();

const STATIC_ROUTES = [
  { path: "", priority: 1.0, changeFrequency: "weekly" as const },
  { path: "/translator", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/dictionary", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/text-speaker", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/srt-player", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/alphabet", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/decks", priority: 0.9, changeFrequency: "daily" as const },
  { path: "/grammar", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/grammar/uyghur", priority: 0.8, changeFrequency: "monthly" as const },
  ...GRAMMAR_CHAPTER_ROUTES,
  { path: "/library", priority: 0.8, changeFrequency: "weekly" as const },
  { path: "/courses", priority: 0.9, changeFrequency: "daily" as const },
  { path: "/explore", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/favorites", priority: 0.6, changeFrequency: "weekly" as const },
  { path: "/memorize", priority: 0.7, changeFrequency: "weekly" as const },
  { path: "/api-docs", priority: 0.4, changeFrequency: "monthly" as const },
];

const LOCALES = ["en-US", "zh-CN", "ug-CN", "eo", "fr-FR", "es-ES", "it-IT", "de-DE"];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const route of STATIC_ROUTES) {
    // Default locale (en-US) — no locale prefix
    entries.push({
      url: `${BASE_URL}${route.path}`,
      lastModified: new Date(),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    });

    // Other locales — no URL prefix since locale is cookie-based,
    // but declare alternate language versions
    for (const locale of LOCALES) {
      if (locale === "en-US") continue;
      entries.push({
        url: `${BASE_URL}${route.path}`,
        lastModified: new Date(),
        changeFrequency: route.changeFrequency,
        priority: route.priority * 0.9,
        alternates: {
          languages: Object.fromEntries(LOCALES.map((l) => [l, `${BASE_URL}${route.path}`])),
        },
      });
    }
  }

  return entries;
}
