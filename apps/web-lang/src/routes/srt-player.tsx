import { createRoute } from "@tanstack/react-router";

import { SrtPlayerClient } from "@/pages/srt-player/srt-player-client";
import { learnLayoutRoute } from "@/routes/_learn";

export const srtPlayerRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "srt-player",
  component: SrtPlayerPage,
  head: () => ({
    meta: [{ title: "SRT Video Player | Learn Languages" }],
  }),
});

function SrtPlayerPage() {
  return <SrtPlayerClient />;
}
