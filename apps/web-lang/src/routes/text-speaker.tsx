import { createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { learnLayoutRoute } from "@/routes/_learn";

export const textSpeakerRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "text-speaker",
  component: lazyRouteComponent(
    () => import("@/features/text-speaker/components/text-speaker-client"),
    "TextSpeakerClient"
  ),
  head: () => ({
    meta: [{ title: "Text Speaker | Learn Languages" }],
  }),
});
