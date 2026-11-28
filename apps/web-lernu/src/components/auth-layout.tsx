import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { GraduationCap } from "lucide-react";

import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { Heading } from "@goddonebianu/design-system/heading";
import { VStack } from "@goddonebianu/design-system/stack";
import { Text } from "@goddonebianu/design-system/text";

import { LanguageSwitcher } from "@/components/language-switcher";

export const authLinkClassName = cn(
  "rounded-sm text-sm font-medium text-primary-500 underline-offset-4 transition-colors",
  "hover:text-primary-600 hover:underline",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="auth-backdrop flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <Link
          to="/login"
          className="flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
          aria-label="lernu.cc"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <GraduationCap size={18} aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight text-foreground">
            学一切<span className="text-primary-500">.</span>cc
          </span>
        </Link>
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 pt-4 pb-16 sm:px-8">
        <div className="w-full max-w-md">
          <Card padding="lg" className="border-border-secondary shadow-primary">
            <VStack gap={6}>
              <div className="flex w-full flex-col gap-2 text-center">
                <Heading
                  level="h1"
                  className="text-2xl font-bold tracking-tight sm:text-3xl"
                >
                  {title}
                </Heading>
                {subtitle ? (
                  <Text tone="muted" size="sm" align="center">
                    {subtitle}
                  </Text>
                ) : null}
              </div>
              <div className="flex w-full flex-col gap-4">{children}</div>
            </VStack>
          </Card>
          <p className="mt-8 text-center text-xs tracking-wide text-muted-foreground">
            lernu.cc
          </p>
        </div>
      </main>
    </div>
  );
}
