import type { Metadata } from "next";
import "./globals.css";
import type { Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { Navbar } from "@/components/layout/Navbar";
import { Toaster } from "sonner";
import { StrictMode } from "react";
import { ThemeProvider } from "@goddonebianu/design-system/theme-provider";
import { getCapabilities } from "@/lib/capability";
import { CapabilityHydrator } from "@/components/capability-hydrator";
import { auth } from "@/lib/auth";
import { PostHogProvider, type PostHogUser } from "./posthog-provider";
import { ugFont } from "./fonts";

// All pages in learn-languages require runtime data (session, DB, LLM config).
// Force dynamic rendering to avoid build-time prerender failures when the DB
// is unreachable during Docker build (DATABASE_URL points at localhost).
export const dynamic = "force-dynamic";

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
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const capabilities = await getCapabilities();
  let posthogUser: PostHogUser | null = null;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session?.user) {
      posthogUser = {
        id: session.user.id,
        email: session.user.email,
        username: session.user.username,
        name: session.user.name,
      };
    }
  } catch {
    // DB unavailable during build — PostHog identify skipped
  }

  return (
    <html lang={locale} className={ugFont.variable} suppressHydrationWarning>
      <body className={`antialiased`}>
        <StrictMode>
          <PostHogProvider user={posthogUser}>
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
      </body>
    </html>
  );
}
