import type { ReactNode } from "react";

import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { VStack } from "@/ui/stack";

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
