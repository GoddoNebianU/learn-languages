import { createRoute } from "@tanstack/react-router";

import { TextSpeakerClient } from "@/features/text-speaker/components/text-speaker-client";
import { learnLayoutRoute } from "@/routes/_learn";

export const textSpeakerRoute = createRoute({
  getParentRoute: () => learnLayoutRoute,
  path: "text-speaker",
  component: TextSpeakerPage,
  head: () => ({
    meta: [{ title: "Text Speaker | Learn Languages" }],
  }),
});

function TextSpeakerPage() {
  return <TextSpeakerClient />;
}
