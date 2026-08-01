import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/Navbar";
import { ugFont } from "./fonts";
import "./globals.css";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={ugFont.variable}>
      <body>
        <NextIntlClientProvider>
          <Navbar />
          <main className="min-h-[var(--page-min-h)] bg-background-secondary">{children}</main>
          <Toaster position="top-center" />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
