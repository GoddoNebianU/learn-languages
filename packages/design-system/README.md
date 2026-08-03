# @goddonebianu/design-system

Pure presentation-layer UI primitives shared across [lernu.cc](https://lernu.cc) projects. Built with Radix UI + class-variance-authority + Tailwind CSS v4.

Ships **TypeScript source** (`.tsx` / `.ts`) — not pre-bundled ESM/CJS. This lets Tailwind v4 scan component classes via `@source` and lets Next.js / Vite compile the TSX directly from `node_modules`.

## Contents

- **32 UI primitives**: `accordion`, `alert`, `avatar`, `badge`, `button`, `card`, `container`, `dialog`, `dropdown-menu`, `empty-state`, `field`, `heading`, `icon-button`, `input`, `label`, `modal`, `navbar`, `popover`, `progress`, `range`, `scroll-area`, `select`, `separator`, `skeleton`, `spinner`, `stack`, `switch`, `table`, `tabs`, `text`, `textarea`, `tooltip`
- **Utilities**: `cn` (clsx + tailwind-merge)
- **Theming**: `theme-provider`, `theme-presets`, `themes.json` (14 presets), `tokens.css`

## Consumption (monorepo)

This package lives at `packages/design-system/` in the lernu.cc monorepo and is consumed by all 5 apps as a pnpm **workspace package** — no git URL, no registry auth, no `preinstall` hook. `pnpm install` at the repo root symlinks it into each app's `node_modules`:

```json
"dependencies": {
  "@goddonebianu/design-system": "workspace:*"
}
```

Bump the package by editing source under `packages/design-system/src/` — consumers pick changes up on the next build (no version bump, no `pnpm update`).

### Consumer wiring

In each app's main CSS (e.g. `globals.css`), after `@import "tailwindcss"`:

```css
@import "@goddonebianu/design-system/tokens.css";
@source "@goddonebianu/design-system";
```

- `@import ... tokens.css` injects the shared design tokens (semantic colors, spacing, radius, shadows, etc.).
- `@source "@goddonebianu/design-system"` tells Tailwind v4 to scan the package source for class names.

And in the app's `next.config.ts`, add the package to `transpilePackages` so the TSX source is compiled:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@goddonebianu/design-system"],
};

export default nextConfig;
```

## Usage

Import each primitive via its explicit subpath. Do **not** use a bare `@goddonebianu/design-system` import (barrel imports are intentionally not supported — use explicit subpaths for tree-shaking and clarity).

```tsx
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { ThemeProvider } from "@goddonebianu/design-system/theme-provider";
```

## Peer dependencies

- `react` >= 18
- `react-dom` >= 18

## License

MIT
