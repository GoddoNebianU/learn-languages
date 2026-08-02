import z from "zod";

// No custom email message: the action's catch block returns an i18n-aware
// fallback, so any Zod message here never reaches the user. Zod's default
// email validation is locale-agnostic.
export const schemaActionInputForgotPassword = z.object({
  email: z.string().email(),
});

export type ActionInputForgotPassword = z.infer<typeof schemaActionInputForgotPassword>;

export interface ActionOutputForgotPassword {
  success: boolean;
  message: string;
}
