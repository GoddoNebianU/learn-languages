import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { auth } from "@/lib/auth";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "My Profile | Learn Languages",
  description: "View and manage your profile settings.",
};

export default async function ProfilePage() {
  if (!(await hasCapability("userProfile"))) {
    redirect("/settings");
  }

  const userId = await getCurrentUserId();

  if (!userId) {
    redirect(loginRedirectUrl("/profile"));
  }

  const session = await auth.api.getSession({ headers: await headers() });

  redirect(session?.user?.username ? `/users/${session.user.username}` : "/decks");
}
