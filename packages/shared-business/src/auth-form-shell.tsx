"use client";
/* ==========================================================================
 * auth-form-shell.tsx — centered column with translated heading
 *
 * Pure layout — no auth logic, no i18n (the title is passed in already
 * translated by the consuming auth page). Used by login / signup /
 * forgot-password / reset-password / logout pages.
 *
 * Extracted from learn-everything's `src/components/AuthFormShell.tsx` and
 * learn-languages' `src/components/ui/AuthFormShell.tsx`, which were
 * near-identical (only the `w-full` class differed; the version below
 * includes it — harmless when the parent already constrains width).
 * ========================================================================== */
import type { ReactNode } from "react";
import { VStack } from "@goddonebianu/design-system/stack";

export interface AuthFormShellProps {
  title: string;
  children: ReactNode;
}

export function AuthFormShell({ title, children }: AuthFormShellProps) {
  return (
    <div className="w-full max-w-sm">
      <VStack gap={4} align="center" justify="center">
        <h1 className="w-full text-center text-3xl font-bold text-foreground">
          {title}
        </h1>
        {children}
      </VStack>
    </div>
  );
}
