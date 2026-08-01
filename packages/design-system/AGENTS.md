# @goddonebianu/design-system

Pure presentation-layer UI primitives for the lernu.cc monorepo. CVA + Radix-based components, `cn`, theme provider/presets, tokens.css. **Zero-business-coupling contract** — no `next/*`, `next-intl`, `better-auth`, `Prisma`, or any project business types allowed as imports. Consumed by all 5 apps via subpath exports (`@goddonebianu/design-system/<name>`); barrel aggregation imports are forbidden at the consumer side.

See the root [`AGENTS.md`](../../AGENTS.md) section「共享资源 · `@goddonebianu/design-system`」for the full scope boundary, entry strategy, and consumer wiring.

## Config contract

- This package MUST NOT read `process.env` directly (enforced by ESLint `no-restricted-syntax` on `process.env.*` MemberExpression access). Any env-derived value (theme, locale, etc.) is the consuming app's responsibility — the package renders purely from props.
- All runtime config MUST be received as props from the consuming app. The package exports stateless presentational components + theme primitives; it never owns runtime configuration.
