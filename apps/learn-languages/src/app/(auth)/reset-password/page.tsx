import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { ResetPasswordClient } from "./ResetPasswordClient";

export default async function ResetPasswordPage() {
  if (!(await hasCapability("email"))) notFound();
  return (
    <Suspense
      fallback={<p>Loading...</p>}
    >
      <ResetPasswordClient />
    </Suspense>
  );
}
