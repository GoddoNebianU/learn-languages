import { Card } from "@goddonebianu/design-system/card";

import { loginRedirectUrl } from "@/lib/config";

interface SignInPromptProps {
  message: string;
  label: string;
  redirectPath: string;
}

export function SignInPrompt({ message, label, redirectPath }: SignInPromptProps) {
  return (
    <Card variant="flat" padding="md">
      <p className="text-sm text-gray-600">{message}</p>
      <p className="mt-3">
        <a
          href={loginRedirectUrl(redirectPath)}
          className="text-sm font-medium text-primary-500 hover:underline"
        >
          {label}
        </a>
      </p>
    </Card>
  );
}
