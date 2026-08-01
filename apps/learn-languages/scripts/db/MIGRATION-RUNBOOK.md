# Migration Runbook — Multi-schema split (auth / learn-languages / learn-together)

Audience: operator executing Wave 1 / T1 of the `learn-together` plan against a
Postgres database that currently holds all `learn-languages` tables in a single
`public` schema.

This runbook covers **(A) dev drill** (already executed — see
`.migration-evidence.txt`) and **(B) production cutover** (human-driven, in a
maintenance window). The dev drill is mandatory before any production run.

---

## 0. What the script does (summary)

`migrate-schemas.sql` is **idempotent** and **transactional** (`BEGIN … COMMIT`,
`\set ON_ERROR_STOP on`). In one pass it:

1. Creates schemas `auth`, `learn-languages`, `learn-together` (`IF NOT EXISTS`).
2. Moves 4 better-auth identity tables (`user`, `session`, `account`,
   `verification`) from `public` → `auth` (`ALTER TABLE … SET SCHEMA`).
3. Moves 14 learn-languages business tables from `public` → `learn-languages`
   (full list in plan T1).
4. Creates `learn-languages.user_profile` (cross-schema FK
   `userId → auth.user.id ON DELETE CASCADE`, plus `UNIQUE ("userId")`).
5. Copies the 5 lang business columns (`displayUsername`, `bio`,
   `currentStreak`, `longestStreak`, `lastActiveDate`) from `auth.user` into
   `user_profile`. **Aborts the transaction if post-copy row counts diverge.**
6. `DROP COLUMN`s those 5 columns from `auth.user` (only reached after the row
   count check passes).
7. Runs final assertions (4 auth tables, 15 learn-languages tables, no leftover
   business columns on `auth.user`).

**Enums `Visibility` and `CardType` stay in `public`.** Prisma 7 multi-schema
does not support `@@schema` on enums; leaving them in `public` lets every
schema resolve them via the default `search_path`. Moving them is a known
non-goal.

**Cross-schema FKs are preserved automatically.** Postgres tracks FK references
by table OID, not by `schema.table` text, so `ALTER TABLE … SET SCHEMA` keeps
every FK valid — `decks."userId" → auth.user.id` works the moment both ends
have moved. Owned sequences (`decks_id_seq`, `cards_id_seq`, …) move with their
column automatically; `nextval('"learn-languages".decks_id_seq')` works without
extra setup.

---

## 1. Prerequisites

- `psql` (≥14; tested on **PostgreSQL 18.4**) and `pg_dump` on PATH.
- Read access to the target DB's connection string.
- For production: a maintenance window (the migration takes seconds but locks
  every table briefly; treat as offline).
- The script is committed at
  `learn-languages/scripts/db/migrate-schemas.sql`.

---

## 2. BACKUP (mandatory, never skip)

Take a logical dump **before** doing anything. The dump is your only rollback
path (the script `DROP COLUMN`s five columns — that step is irreversible
without a backup).

```sh
# Use the EXACT connection string of the DB you are about to migrate.
DATABASE_URL="postgres://postgres@localhost:5432/learn_languages_dev"   # dev
# DATABASE_URL="<production DSN>"                                       # prod

pg_dump "$DATABASE_URL" -F p -f "$(date +%Y%m%dT%H%M%SZ)-pre-migration.sql"
ls -lh "$(date +%Y%m%dT%H%M%SZ)-pre-migration.sql"
```

Production note: also snapshot the managed-DB instance (Vercel Postgres /
Neon / Supabase all expose point-in-time recovery) — belt and braces.

---

## 3. DEV DRILL (reproducible sanity check)

Goal: prove the script works against a realistic copy of the data before
touching production. **This has already been done for the current dev DB** —
see `.migration-evidence.txt` for the full capture.

```sh
cd learn-languages/scripts/db

# 1) backup (one-off snapshot for rollback during drill)
pg_dump "postgres://postgres@localhost:5432/learn_languages_dev" \
  > dev-backup-pre-migration.sql

# 2) capture BEFORE row counts
psql "postgres://postgres@localhost:5432/learn_languages_dev" -At -F'|' \
  -c "SELECT 'user', count(*) FROM \"user\" UNION ALL SELECT 'session', count(*) FROM session UNION ALL SELECT 'account', count(*) FROM account UNION ALL SELECT 'verification', count(*) FROM verification UNION ALL SELECT 'system_config', count(*) FROM system_config UNION ALL SELECT 'decks', count(*) FROM decks UNION ALL SELECT 'cards', count(*) FROM cards UNION ALL SELECT 'card_meanings', count(*) FROM card_meanings UNION ALL SELECT 'card_examples', count(*) FROM card_examples UNION ALL SELECT 'deck_favorites', count(*) FROM deck_favorites UNION ALL SELECT 'follows', count(*) FROM follows UNION ALL SELECT 'api_keys', count(*) FROM api_keys UNION ALL SELECT 'activity_logs', count(*) FROM activity_logs UNION ALL SELECT 'lesson_progress', count(*) FROM lesson_progress UNION ALL SELECT 'course_comments', count(*) FROM course_comments UNION ALL SELECT 'course_ratings', count(*) FROM course_ratings UNION ALL SELECT 'course_enrollments', count(*) FROM course_enrollments UNION ALL SELECT 'ai_cache', count(*) FROM ai_cache ORDER BY 1;" \
  > dev-before-counts.txt

# 3) run the migration (ON_ERROR_STOP=1 ⇒ any error aborts immediately)
psql -v ON_ERROR_STOP=1 -f migrate-schemas.sql \
  "postgres://postgres@localhost:5432/learn_languages_dev"

# 4) verify (Acceptance block — see §5 below)
psql "postgres://postgres@localhost:5432/learn_languages_dev" \
  -c '\dt auth.*' \
  -c '\dt "learn-languages".*' \
  -c '\dt public.*' \
  -c '\d "auth"."user"' \
  -c '\d "learn-languages".user_profile'

# 5) idempotency: re-run, expect every step to SKIP with NOTICE and exit 0
psql -v ON_ERROR_STOP=1 -f migrate-schemas.sql \
  "postgres://postgres@localhost:5432/learn_languages_dev"
```

If anything in step 3 errors: the transaction rolled back, the DB is unchanged,
re-run from step 1 after fixing the cause.

---

## 4. PRODUCTION CUTOVER (human-driven, maintenance window)

**Operator checklist:**

1. **Announce the window.** Users will be briefly unable to log in / use lang
   features while the app is stopped and tables are locked.
2. **Stop write traffic.** Scale learn-languages (and any other app writing to
   this DB) to 0 instances / put up a maintenance page. Read traffic can stay
   up but isn't required.
3. **Confirm the production DSN.** This is the only place `.env.production`
   enters the procedure — read the `DATABASE_URL` value, do **not** modify
   the file.

   ```sh
   # Print only — never write production DSN into a script or commit it.
   grep '^DATABASE_URL=' learn-languages/.env.production
   ```

4. **Backup (§2)** using the production DSN. Verify the dump is non-empty and
   recent (`ls -lh`, `head -50`).
5. **Capture BEFORE counts** (same query as §3 step 2) → `prod-before-counts.txt`.
6. **Run the migration.**

   ```sh
   psql -v ON_ERROR_STOP=1 -f migrate-schemas.sql "$PROD_DATABASE_URL"
   ```

   This must finish in seconds. If it errors, the transaction is rolled back
   automatically — proceed to **Rollback (§6)** only if state looks
   half-applied after the abort (it should not).

7. **Run every Acceptance check (§5)** against production. Save the output as
   `prod-post-evidence.txt`.
8. **Deploy the T2 `prisma/schema.prisma`** (datasource `schemas=[...]`,
   `@@schema(...)` per model, `UserProfile` model). Run
   `DATABASE_URL="$PROD_DATABASE_URL" pnpm prisma generate` then
   `pnpm prisma db push` and confirm the push reports **"no schema change"**
   for `auth` tables and no drift on `learn-languages` tables.
9. **Restore traffic.** Scale learn-languages back up. Watch logs for the
   first 5–10 minutes for any cross-schema query errors.

---

## 5. ACCEPTANCE checks (run after every migration, dev or prod)

All eight must pass. Each one is a one-liner; paste into `psql "$DB_URL"`.

```sql
-- (1) auth schema holds exactly 4 tables
\dt auth.*
-- expect: account / session / user / verification (4 rows)

-- (2) learn-languages schema holds 14 lang tables + user_profile = 15
\dt "learn-languages".*
-- expect: 15 rows including user_profile

-- (3) learn-together schema exists and is empty (Wave 4 will populate)
\dt learn-together.*
-- expect: "Did not find any tables" — schema presence is enough

-- (4) public schema has no tables left
\dt public.*
-- expect: "Did not find any tables"

-- (5) auth.user is pure better-auth identity (no lang business columns)
\d "auth"."user"
-- expect: id / name / email / emailVerified / image / createdAt /
--         updatedAt / username   — NO displayUsername / bio /
--         currentStreak / longestStreak / lastActiveDate

-- (6) user_profile has UNIQUE(userId) + cross-schema FK + ON DELETE CASCADE
\d "learn-languages".user_profile
-- expect: user_profile_userId_unique UNIQUE, user_profile_userId_fkey
--         FOREIGN KEY ("userId") REFERENCES auth."user"(id) ON DELETE CASCADE

-- (7) cross-schema FK decks."userId" -> auth.user.id survived
SELECT conname, conrelid::regclass, confrelid::regclass, confdeltype
FROM pg_constraint
WHERE contype='f' AND conrelid='"learn-languages".decks'::regclass
  AND confrelid='"auth"."user"'::regclass;
-- expect: 1 row, confdeltype='c' (CASCADE)

-- (8) sequence moved with its table
SELECT nextval('"learn-languages".decks_id_seq');
-- expect: returns an integer, no error

-- (9) row-count equality (data integrity gate)
SELECT (SELECT count(*) FROM "auth"."user")        AS auth_user_count,
       (SELECT count(*) FROM "learn-languages".user_profile) AS profile_count;
-- expect: two equal non-negative integers

-- (10) row counts unchanged vs BEFORE (run the §3 step-2 query again
--      and diff against the captured prod-before-counts.txt)
```

**Row-count diff rule (anti `misleading_success_output`):** "no errors" is not
success. Every moved table's count must match its pre-migration count exactly.
`auth.user` count must equal `user_profile` count. Any divergence = rollback.

---

## 6. ROLLBACK

The migration contains an irreversible step (`DROP COLUMN` on `auth.user`).
There is **no in-place reverse migration**. Rollback = restore the dump taken
in §2.

```sh
# 1) Stop app traffic (same as cutover step 2).
# 2) Drop and recreate the DB (or restore into a fresh DB and repoint).
dropdb "$PROD_DATABASE_URL"
createdb "$PROD_DATABASE_URL"
psql "$PROD_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f "<timestamp>-pre-migration.sql"
# 3) Redeploy the pre-T2 learn-languages build (the one whose
#    prisma/schema.prisma still expects all columns on public.user).
# 4) Restore traffic.
```

If only T2's `prisma db push` failed (i.e. the SQL migration itself succeeded
but Prisma couldn't reconcile): you usually **don't** need a full rollback —
the SQL state is correct. Investigate the Prisma drift first; only roll back
if T2 cannot be made to converge.

---

## 7. Operator pitfalls (gotchas logged during dev drill)

- **Always quote `"user"`** in DDL/queries — `user` is a reserved word in
  Postgres. The script handles this; ad-hoc `psql` checks must too.
- **Always quote the schema `"learn-languages"`** — the hyphen makes it
  non-identifier-safe. Use `'"learn-languages".tbl'` in `nextval()` / `to_regclass()`.
- **CamelCase columns are case-sensitive.** `userId`, `displayUsername`,
  `emailVerified`, `currentStreak`, `longestStreak`, `lastActiveDate` must be
  double-quoted or queries silently miss them.
- **Don't run partial steps.** The script is one transaction; if you
  `BEGIN` manually and `COMMIT` partway, you can leave `auth.user` with
  business columns but `user_profile` already populated — re-running is still
  safe (the INSERT is guarded by an empty-table check), but reasoning about
  half-states is unnecessary if you just let the script run end-to-end.
- **`gen_random_uuid()`** is built into PG ≥13; no extension needed. Confirmed
  on PG 18.4.
- **`timestamp(3) without time zone`** (not `timestamptz`) is used for
  `user_profile.createdAt/updatedAt/lastActiveDate` to match Prisma 7's
  default `DateTime` mapping — keeps T2 `db push` a no-op.

---

## 8. Artifacts

| Path                           | Purpose                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `migrate-schemas.sql`          | The idempotent migration script.                                                                         |
| `MIGRATION-RUNBOOK.md`         | This document.                                                                                           |
| `.migration-evidence.txt`      | Captured dev-DB proof: before/after counts, schema listings, FK/UNIQUE/nextval dumps, idempotency rerun. |
| `dev-backup-pre-migration.sql` | Dev pre-migration dump (kept for re-running drills from a known state).                                  |
