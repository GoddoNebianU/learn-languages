import tseslint from "typescript-eslint";

/**
 * @lernu/shared-business ESLint config.
 *
 * Business-coupled shared components (i18n/auth-aware). auth shape is consumed
 * via type passthrough only — never imported directly. The single enforced rule
 * bans `process.env` access so config can never leak into the package; consumers
 * must pass all configuration via props (AGENTS.md auth shape via type
 * passthrough contract).
 *
 * Only the TS parser is wired (no recommended rulesets) — no other lint rules
 * are enforced beyond no-restricted-syntax.
 */
export default tseslint.config({
  files: ["**/*.{ts,tsx}"],
  languageOptions: {
    parser: tseslint.parser,
  },
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector:
          "MemberExpression[object.name='process'][property.name='env']",
        message:
          "shared-business must not read process.env — receive config as props (per AGENTS.md auth shape via type passthrough contract)",
      },
    ],
  },
});
