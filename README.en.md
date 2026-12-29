# Learn Languages

[简体中文](README.md) · [MIT](LICENSE)

Study French, Italian, Latin and Uyghur through reading, dialogue, grammar and exercises. Save words to decks and review them with flashcards. The browser app and API share one origin.

![Text reader and voice selection](screenshots/speaker-en.png)

## Run locally

Install Bun 1.5.0, Node.js 24 LTS and PostgreSQL. Start PostgreSQL, then run the following commands from the repository root.

```sh
bun install --frozen-lockfile
createdb learn_languages
cp apps/server/.env.example apps/server/.env
openssl rand -hex 32
```

Set `BETTER_AUTH_SECRET` to the generated value. Configure the database, SMTP, language model and speech service in the new file. Use a fresh database for initial setup.

```sh
(cd apps/server && bun run db:generate && bun run db:deploy)
bun run dev:server
```

In a second terminal, run `bun run dev:lang` and open [the app](http://localhost:43231).

## Work on the project

- Run `bun run check` for formatting, unit tests, type checks and builds.
- Install Chromium with `(cd apps/server && bunx playwright install --only-shell chromium)`. Run `bun run test:e2e` as a non-root user with PostgreSQL tools on PATH. It uses a temporary cluster and an in-memory mailbox.
- Run `bun run coursegen --help` for the [course tools](docs/courses.md). The default workspace writes directly to `courses/`. Use `--workspace` to isolate drafts.
- [Deployment](docs/deploy.md) runs through GitHub Actions. CI builds the executable and SPA. Deploy transfers the tested release over SSH and checks both revisions.
