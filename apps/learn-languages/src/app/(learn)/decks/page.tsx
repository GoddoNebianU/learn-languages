import type { Metadata } from "next";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { DecksClient } from "./DecksClient";

export const metadata: Metadata = {
  title: "Decks | Learn Languages",
  description: "Explore decks, manage your own decks, and view favorites.",
};

export default async function DecksPage() {
  const userId = await getCurrentUserId();
  return <DecksClient userId={userId} />;
}
