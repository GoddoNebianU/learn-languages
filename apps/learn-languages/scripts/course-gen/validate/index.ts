export type { Issue, Severity, Validator } from "./types";
export { composeValidators, runValidators, hasErrors, formatIssuesAsFeedback } from "./types";
export { forbiddenFormsValidator } from "./forbidden-forms";
export { paradigmMembershipValidator } from "./paradigm-membership";
export { closedSetClaimsValidator } from "./closed-set-claims";
export { draftDetectionValidator } from "./draft-detection";

import { composeValidators } from "./types";
import { forbiddenFormsValidator } from "./forbidden-forms";
import { paradigmMembershipValidator } from "./paradigm-membership";
import { closedSetClaimsValidator } from "./closed-set-claims";
import { draftDetectionValidator } from "./draft-detection";

export const allValidators = composeValidators(
  forbiddenFormsValidator,
  paradigmMembershipValidator,
  closedSetClaimsValidator,
  draftDetectionValidator,
);
