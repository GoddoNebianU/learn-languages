# Learn Languages

An open-source, self-hostable language-learning platform. It ships a Bun + Hono API, a React single-page app, built-in authentication, and AI-assisted learning tools.

## Screenshots

| Course catalog                                                                                 | Lesson                                                                                                    |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Course catalog with French, Italian, Latin and Uyghur course cards](screenshots/courses.png) | ![French lesson 1 dialogue with speakers, IPA and per-line translations](screenshots/lesson-dialogue.png) |

![Course catalog on a mobile viewport](screenshots/courses-mobile.png)

> Screenshots use the course data bundled with the repository. AI translation, dictionary and speech features require API keys.

## Features

- **Decks & flashcards** — spaced-repetition style review with card management
- **Courses & lessons** — structured courses with reading, vocabulary and grammar
- **Dictionary & translator** — AI-powered lookup, translation and IPA
- **Text-to-speech** — listen to words, sentences and lessons
- **AI explanations** — streaming explanations for selected text
- **Grammar reference** — RTL-aware grammar chapters and tables
- **Accounts** — email/password auth, email verification, password reset, API keys
- **Bilingual UI** — English and Simplified Chinese

## Tech stack

| Layer      | Choice                                                         |
| ---------- | -------------------------------------------------------------- |
| Runtime    | [Bun](https://bun.sh)                                          |
| Backend    | [Hono](https://hono.dev)                                       |
| Frontend   | React 19 + Vite 8 + TanStack Router/Query                      |
| Styling    | Tailwind CSS v4 + Radix UI primitives (shared design system)   |
| Database   | PostgreSQL + Prisma 7 (`@prisma/adapter-pg`)                   |
| Auth       | [better-auth](https://www.better-auth.com) with Prisma adapter |
| Validation | Zod 4                                                          |

## Repository layout

```
apps/server          Bun + Hono backend: auth, language APIs, AI, SPA hosting
apps/web-lang        Vite + React SPA: learning tools and auth pages
packages/design-system   Presentation-layer UI primitives
packages/i18n            Locale constants, cookie helpers, minimal i18n
packages/config          Shared TypeScript / Vite configuration
docs/                    Architecture and self-hosting notes
```

The companion CLI that generates course packages lives in a separate repository: [`learn-languages-course-generator`](https://github.com/GoddoNebianU/learn-languages-course-generator).

## Getting started

### Prerequisites

- Bun 1.4+
- PostgreSQL 14+

### Install and run

```bash
bun install

cp apps/server/.env.example apps/server/.env
# edit apps/server/.env: DATABASE_URL, BETTER_AUTH_SECRET, SMTP_*, LLM_API_KEY, TTS_API_KEY

cd apps/server
bun run db:generate
bun run db:push
cd ../..

bun run dev:server   # API at http://localhost:43220
bun run dev:lang     # SPA at http://localhost:43231 (/api proxies to :43220)
```

Open <http://localhost:43231>.

## Environment variables

Copy `apps/server/.env.example` and fill in what you need.

| Variable                | Required | Purpose                                                     |
| ----------------------- | -------- | ----------------------------------------------------------- |
| `DATABASE_URL`          | yes      | PostgreSQL connection string                                |
| `BETTER_AUTH_SECRET`    | yes      | better-auth signing secret (`openssl rand -hex 32`)         |
| `BETTER_AUTH_URL`       | yes      | Public origin users visit (e.g. `https://lang.example.com`) |
| `EXTRA_TRUSTED_ORIGINS` | no       | Comma-separated extra origins trusted by better-auth        |
| `SMTP_*`                | yes      | Verification and password-reset email                       |
| `LLM_API_KEY`           | yes      | OpenAI-compatible chat completion key                       |
| `LLM_API_URL`           | yes      | Chat completion endpoint                                    |
| `LLM_MODEL_NAME`        | yes      | Model name                                                  |
| `TTS_API_KEY`           | yes      | Text-to-speech provider key                                 |
| `ENABLE_*`              | no       | Feature flags (signup, profiles, social, email)             |
| `WEB_ROOT`              | prod     | Directory containing the built SPA (`apps/web-lang/dist`)   |

`apps/web-lang` reads only build-time `VITE_*` variables. `VITE_BETTER_AUTH_URL` is optional and defaults to the current origin.

## Build and self-host

```bash
docker compose up -d --build
```

The image builds the SPA, runs the Bun server and serves both from one origin. See [`docs/ops/SELF-HOSTING.md`](docs/ops/SELF-HOSTING.md) for database setup, reverse proxy and environment guidance. Deployment-specific values (hosts, domains, registries) are intentionally not committed.

## Quality gates

```bash
bun test
bun run typecheck
bun run build
bun run lint
bun run lint:auth-schema-drift
bun run lint:docs
```

## License

[MIT](LICENSE) © 2026 GoddoNebianU
