import { createRouter } from "@tanstack/react-router";

import { indexRoute } from "@/routes/index";
import { pitchEchoRoute } from "@/routes/pitch-echo";
import { pitchPracticeRoute } from "@/routes/pitch-practice";
import { recorderRoute } from "@/routes/recorder";
import { rootRoute } from "@/routes/root";
import { tinWhistleRoute } from "@/routes/tin-whistle";

const routeTree = rootRoute.addChildren([
  indexRoute,
  pitchEchoRoute,
  pitchPracticeRoute,
  recorderRoute,
  tinWhistleRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
