"use client";

import React from "react";
import { VStack } from "@goddonebianu/design-system/stack";

export interface AuthFormShellProps {
  title: string;
  children: React.ReactNode;
}

export function AuthFormShell({ title, children }: AuthFormShellProps) {
  return (
    <div className="max-w-sm">
      <VStack gap={4} align="center" justify="center">
        <h1 className="w-full text-center text-3xl font-bold text-foreground">{title}</h1>
        {children}
      </VStack>
    </div>
  );
}
