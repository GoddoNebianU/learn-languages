import type { ReactNode } from "react";

import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { VStack } from "@goddonebianu/design-system/stack";

interface CardListProps {
  children: ReactNode;
  className?: string;
}

/** Bordered list shell used by decks/cards. */
export function CardList({ children, className }: CardListProps) {
  return (
    <Card
      variant="bordered"
      padding="none"
      className={cn("max-h-none overflow-visible", className)}
    >
      <VStack gap={0} align="stretch">
        {children}
      </VStack>
    </Card>
  );
}
