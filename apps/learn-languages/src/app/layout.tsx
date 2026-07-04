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

export const metadata: Metadata = {
  title: "Learn Languages",
  description: "A Website to Learn Languages",
  manifest: "/manifest.json",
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
