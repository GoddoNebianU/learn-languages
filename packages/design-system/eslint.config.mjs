import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/**
 * @goddonebianu/design-system ESLint config.
 *
 * Pure presentation-layer package — zero business coupling (no next/*, no
 * next-intl, no better-auth, no Prisma). The single enforced rule bans
 * `process.env` access so config can never leak into the package; consumers
 * must pass all configuration via props (AGENTS.md zero-business-coupling
 * contract).
 *
 * Only the TS parser is wired (no recommended rulesets) — no other lint rules
 * are enforced beyond no-restricted-syntax. The react-hooks plugin is
 * registered (with set-state-in-effect as a warning, matching the apps'
 * convention) solely so the pre-existing
 * `// eslint-disable-next-line react-hooks/set-state-in-effect` directive in
 * theme-provider.tsx resolves to a known, enabled rule (ESLint 9 reports
 * unknown rule ids in disable directives as errors).
 */
export default tseslint.config({
  files: ["**/*.{ts,tsx}"],
  languageOptions: {
    parser: tseslint.parser,
  },
  plugins: {
    "react-hooks": reactHooks,
  },
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector:
          "MemberExpression[object.name='process'][property.name='env']",
        message:
          "design-system must not read process.env — receive config as props (per AGENTS.md zero-business-coupling contract)",
      },
    ],
    "react-hooks/set-state-in-effect": "warn",
  },
});
