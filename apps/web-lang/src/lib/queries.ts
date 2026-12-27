import { useQuery } from "@tanstack/react-query";

import {
  EMPTY_SESSION,
  getCapabilities,
  getSession,
  type Capabilities,
  type SessionPayload,
} from "@/lib/api";

export const sessionQueryKey = ["session"] as const;
const capabilitiesQueryKey = ["capabilities"] as const;

export function useSession(): SessionPayload {
  const query = useQuery({
    queryKey: sessionQueryKey,
    queryFn: getSession,
    initialData: EMPTY_SESSION,
    initialDataUpdatedAt: 0,
    staleTime: 60_000,
    retry: false,
  });
  return query.data;
}

export function useCapabilities(): Capabilities {
  const query = useQuery({
    queryKey: capabilitiesQueryKey,
    queryFn: getCapabilities,
    initialData: { signup: false, userProfile: true },
    initialDataUpdatedAt: 0,
    staleTime: 60_000,
    retry: false,
  });
  return query.data;
}
