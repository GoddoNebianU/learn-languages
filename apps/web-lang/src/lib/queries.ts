import { useQuery } from "@tanstack/react-query";

import {
  EMPTY_SESSION,
  FALLBACK_CAPABILITIES,
  getCapabilities,
  getSession,
  type Capabilities,
  type SessionPayload,
} from "@/lib/api";

export const sessionQueryKey = ["session"] as const;
export const capabilitiesQueryKey = ["capabilities"] as const;

/**
 * Cross-subdomain SSO session, fetched once per page load.
 *
 * No polling: the session only changes after a full-page trip to the host
 * (`/login` or `/logout`), which reloads this SPA anyway.
 *
 * `initialDataUpdatedAt: 0` is load-bearing: without it, `initialData` is
 * treated as fresh for `staleTime` and the query never hits the network. The
 * bootstrap payload renders instantly, then the real session replaces it on
 * mount.
 */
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

/**
 * Feature capabilities. Starts from the build-time fallback so the navbar never
 * flashes an empty shell while the gateway responds; `initialDataUpdatedAt: 0`
 * forces the one real fetch on mount.
 */
export function useCapabilities(): Capabilities {
  const query = useQuery({
    queryKey: capabilitiesQueryKey,
    queryFn: getCapabilities,
    initialData: FALLBACK_CAPABILITIES,
    initialDataUpdatedAt: 0,
    staleTime: 60_000,
    retry: false,
  });
  return query.data;
}
