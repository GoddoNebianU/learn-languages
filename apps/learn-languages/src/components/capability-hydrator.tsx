"use client";

import { useEffect } from "react";
import { useCapabilityStore, type CapabilityState } from "@/lib/capability/capability-store";

interface CapabilityHydratorProps {
  capabilities: Record<string, boolean>;
  children: React.ReactNode;
}

export function CapabilityHydrator({ capabilities, children }: CapabilityHydratorProps) {
  const hydrate = useCapabilityStore((s: CapabilityState) => s.hydrate);
  useEffect(() => {
    hydrate(capabilities);
  }, [hydrate, capabilities]);
  return <>{children}</>;
}
