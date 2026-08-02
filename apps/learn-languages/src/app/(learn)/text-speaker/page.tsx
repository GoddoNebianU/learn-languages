import { TextSpeakerClient } from "./TextSpeakerClient";
import { getCurrentUserId } from "@/modules/shared/action-utils";

export default async function Page() {
  const userId = await getCurrentUserId();
  return <TextSpeakerClient userId={userId} />;
}
