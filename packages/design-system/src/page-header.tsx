import { VStack } from "./stack";
import { cn } from "./cn";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  className?: string;
}

/** 页面标题。 */
export function PageHeader({ title, subtitle, className }: PageHeaderProps) {
  return (
    <VStack gap={2} className={cn("mb-6", className)}>
      <h1 className="text-2xl font-bold text-foreground md:text-3xl">
        {title}
      </h1>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </VStack>
  );
}
