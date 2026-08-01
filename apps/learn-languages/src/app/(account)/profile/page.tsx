import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { auth } from "@/lib/auth";
import { loginRedirectUrl } from "@/lib/auth-redirect";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "My Profile | Learn Languages",
  description: "View and manage your profile settings.",
};

export default async function ProfilePage() {
  if (!(await hasCapability("userProfile"))) {
    redirect("/settings");
  }

  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user?.id) {
    redirect(loginRedirectUrl("/profile"));
  }

  redirect(session.user.username ? `/users/${session.user.username}` : "/decks");
}
