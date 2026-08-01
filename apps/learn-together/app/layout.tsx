import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Toaster } from "sonner";
import { ThemeProvider } from "@goddonebianu/design-system/theme-provider";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://room.lernu.cc";

export const metadata: Metadata = {
  title: {
    default: "Learn Together — lernu.cc",
    template: "%s | Learn Together",
  },
  description:
    "Learn Together — collaborative study rooms for focused learning. Part of the lernu.cc learning hub.",
  metadataBase: new URL(BASE_URL),
  openGraph: {
    type: "website",
    siteName: "Learn Together",
    title: "Learn Together — lernu.cc",
    description:
      "Collaborative study rooms for focused learning. Part of the lernu.cc learning hub.",
    url: BASE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Learn Together — lernu.cc",
    description:
      "Collaborative study rooms for focused learning. Part of the lernu.cc learning hub.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>
          <NextIntlClientProvider>
            <Navbar />
            <main className="min-h-[var(--page-min-h)] bg-background-secondary">{children}</main>
            <Toaster />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
