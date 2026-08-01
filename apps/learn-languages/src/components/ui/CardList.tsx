/**
 * CardList - 可滚动的卡片列表容器
 *
 * 使用 Design System 重写的卡片列表组件
 */
import { VStack } from "@goddonebianu/design-system/stack";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";

interface CardListProps {
  children: React.ReactNode;
  className?: string;
}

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
