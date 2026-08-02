import { TranslatorClient } from "./TranslatorClient";
import { getCurrentUserId } from "@/modules/shared/action-utils";

export default async function Page() {
  const userId = await getCurrentUserId();
  return <TranslatorClient userId={userId} />;
}
