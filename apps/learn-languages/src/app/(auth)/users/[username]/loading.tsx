import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { VStack } from "@goddonebianu/design-system/stack";

export default function Loading() {
  return (
    <VStack gap={6}>
      <Skeleton variant="rectangular" className="h-40 w-full" />
      <Skeleton variant="rectangular" className="h-48 w-full" />
      <Skeleton variant="rectangular" className="h-48 w-full" />
    </VStack>
  );
}
