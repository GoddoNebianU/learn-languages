import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { SignUpClient } from "./SignUpClient";

export default async function SignUpPage() {
  if (!(await hasCapability("signup"))) notFound();
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-start justify-center pt-8">
          <p>Loading...</p>
        </div>
      }
    >
      <SignUpClient />
    </Suspense>
  );
}
