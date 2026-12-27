import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";

export const srtPlayerRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "srt-player",
  component: lazyRouteComponent(
    () => import("@/pages/srt-player/srt-player-client"),
    "SrtPlayerClient"
  ),
  head: () => ({
    meta: [{ title: "SRT Video Player | Learn Languages" }],
  }),
});
