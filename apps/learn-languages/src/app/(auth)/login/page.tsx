import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { LoginClient } from "./LoginClient";

export default async function LoginPage() {
  if (!(await hasCapability("signup"))) notFound();
  return (
    <Suspense
      fallback={<p>Loading...</p>}
    >
      <LoginClient />
    </Suspense>
  );
}
