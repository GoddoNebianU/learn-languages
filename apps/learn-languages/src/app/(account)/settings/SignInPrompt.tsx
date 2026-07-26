import Link from "next/link";
import { Card } from "@goddonebianu/design-system/card";

interface SignInPromptProps {
  requireAuth: string;
  signIn: string;
  redirectPath: string;
}

export function SignInPrompt({ requireAuth, signIn, redirectPath }: SignInPromptProps) {
  return (
    <Card variant="flat" padding="md">
      <p className="text-sm text-gray-600">{requireAuth}</p>
      <p className="mt-3">
        <Link
          href={`/login?redirect=${encodeURIComponent(redirectPath)}`}
          className="text-sm font-medium text-primary-500 hover:underline"
        >
          {signIn}
        </Link>
      </p>
    </Card>
  );
}
