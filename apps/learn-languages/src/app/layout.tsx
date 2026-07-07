import type { Metadata } from "next";
import "./globals.css";
import type { Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Navbar } from "@/components/layout/Navbar";
import { Toaster } from "sonner";
import { StrictMode } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { Analytics } from '@vercel/analytics/next';
import { getCapabilities } from "@/lib/capability";
import { CapabilityHydrator } from "@/components/capability-hydrator";
import { PostHogProvider } from "./posthog-provider";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
};

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://lang.lernu.cc";

export const metadata: Metadata = {
  title: {
    default: "Learn Languages — AI-Powered Language Learning",
    template: "%s | Learn Languages",
  },
  description:
    "A modern language learning platform with AI-powered translation, dictionary, text-to-speech, flashcard tools, and interactive courses.",
  manifest: "/manifest.json",
  metadataBase: new URL(BASE_URL),
  openGraph: {
    type: "website",
    siteName: "Learn Languages",
    title: "Learn Languages — AI-Powered Language Learning",
    description:
      "AI-powered translation, dictionary, TTS, flashcard memorization, and interactive language courses.",
    url: BASE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Learn Languages",
    description:
      "AI-powered translation, dictionary, TTS, flashcard memorization, and interactive language courses.",
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    languages: {
      "en-US": `${BASE_URL}/en-US`,
      "zh-CN": `${BASE_URL}/zh-CN`,
      "ja-JP": `${BASE_URL}/ja-JP`,
      "ko-KR": `${BASE_URL}/ko-KR`,
      "de-DE": `${BASE_URL}/de-DE`,
      "fr-FR": `${BASE_URL}/fr-FR`,
      "it-IT": `${BASE_URL}/it-IT`,
      "ug-CN": `${BASE_URL}/ug-CN`,
      eo: `${BASE_URL}/eo`,
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const capabilities = await getCapabilities();

  return (
    <html lang={locale} data-density="compact" suppressHydrationWarning>
      <body className={`antialiased`}>
        <StrictMode>
          <PostHogProvider>
            <ThemeProvider>
              <NextIntlClientProvider>
                <CapabilityHydrator capabilities={capabilities}>
                  <Navbar />
                  <div data-layout-container className="min-h-[var(--page-min-h)] bg-white">
                    {children}
                  </div>
                  <Toaster />
                </CapabilityHydrator>
              </NextIntlClientProvider>
            </ThemeProvider>
          </PostHogProvider>
        </StrictMode>
        <Analytics />
      </body>
    </html>
  );
}
