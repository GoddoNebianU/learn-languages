# @lernu/shared-business

Business-coupling-allowed shared components for the lernu.cc monorepo. Cross-app isomorphic business components (`language-switcher`, `auth-form-shell`, shared next-intl messages) that would otherwise be copy-pasted across consumers. **Auth shape via type passthrough contract** — the package references auth types only via props (typed interfaces declared inline or imported as `import type`), never by directly importing better-auth or its Prisma client. Deps: `@goddonebianu/design-system` (`workspace:*`) + `lucide-react`; peer-deps `next` / `next-intl` / `react`.

See the root [`AGENTS.md`](../../AGENTS.md) section「共享资源 · `@lernu/shared-business`」for the full scope, entry strategy, and consumer wiring.

## Config contract

- This package MUST NOT read `process.env` directly (enforced by ESLint `no-restricted-syntax` on `process.env.*` MemberExpression access). Env-derived values (auth origin, locale, base URL) are the consuming app's responsibility — pass them as props.
- All runtime config MUST be received as props from the consuming app. The package may declare typed interfaces for auth/session shape (type passthrough), but it must not instantiate or read those values itself.
