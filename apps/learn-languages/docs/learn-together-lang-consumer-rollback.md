# learn-languages Consumer Rollback Runbook (learn-together Wave 3)

**Scope:** Production rollback procedure for the learn-together Wave 3 changes
that demoted `learn-languages` (lang) from a standalone better-auth app to a
thin SSO consumer of `learn-everything` (the `lernu.cc` host). Covers tasks
T1 (multi-schema migration), T2 (Prisma multiSchema + `UserProfile`), T3
(auth-schema drift guard), T12 (thin better-auth instance), T13 (delete auth
UI / routes / email + profile/streak split-write to `UserProfile`), T14 (login
redirects to `lernu.cc` + two-step signOut + SMTP removal).

**Audience:** Operator on call when lang consumer mode misbehaves in
production. Assumes familiarity with Vercel deployments, Postgres `psql` /
`pg_restore`, and the workspace layout in
[`lernu.cc/AGENTS.md`](../../../AGENTS.md).

**Related:**

- Plan source: `.omo/plans/learn-together.md` T11–T15
- Dev verification evidence + cookie-name asymmetry post-mortem: `.omo/notepads/learn-together/learnings.md` (T11, T12, T13, T14, T15)
- Migration script: `scripts/db/migrate-schemas.sql`
- Pre-migration DB dump (dev): `scripts/db/dev-backup-pre-migration.sql`
- Drift guard: `scripts/lint/check-auth-schema-drift.ts`

---

## 1. Architecture context — what changed

**Before T11–T14 (standalone):** lang owned the full better-auth lifecycle —
signup, email verification, login, logout, password reset, IP throttling,
SMTP, the `auth.*` database tables in `public`, and a single fat `User` model
that mixed identity fields (`username`, `displayUsername`, `email`,
`emailVerified`, `image`) with lang business fields (`bio`, `currentStreak`,
`longestStreak`, `lastActiveDate`).

**After T11–T14 (thin consumer):**

- The `auth` schema (4 better-auth identity tables + `authevent`) is now owned
  by the `learn-everything` host. lang still mirrors the auth models in its
  `prisma/schema.prisma` (required so its own `prisma db push` does not drop
  them — see T3 learnings) but never writes auth DDL (`pnpm db:push-safe`
  guard + Husky `pre-push` hook + CI gate).
- lang's `src/lib/auth/index.ts` is 45 lines: `prismaAdapter` + `secret` +
  `baseURL` + `crossSubDomainCookies` + `trustedOrigins` +
  `plugins: [nextCookies(), username()]`. `useSecureCookies` is pinned to
  `NODE_ENV === "production"` so the cookie name is identical across host and
  consumer in every environment (dev bug found in T11, fixed in T12).
- lang has no `/api/auth/*` route, no login/signup/forgot-password/reset/logout
  pages, no `lib/email/*`, no SMTP capability. Login links redirect to
  `https://lernu.cc/login?redirect=<absolute lang URL>`. signOut is two-step:
  `auth.api.signOut` invalidates the shared DB session row, then redirects to
  `https://lernu.cc/logout` so the host can clear the parent-domain cookie
  (RFC 6265 — a subdomain response cannot delete a `.lernu.cc` cookie).
- lang's `User` model is identity-only. Business fields live in
  `learn-languages.user_profile` (8 columns: `id`, `userId`, `bio`,
  `currentStreak`, `langestStreak`, `lastActiveDate`, `createdAt`,
  `updatedAt`). `auth.user` carries `displayUsername` (the `username()`
  plugin's identity field) but NOT `bio`/streaks.
- lang's `auth-repository.ts` flattens `User + UserProfile` back to the
  pre-T13 DTO shape (`repoFindUserById` returns `{ ...identity, bio, streaks }`
  via `flattenUserProfile`), so the action/service/consumer layers are
  unchanged. `repoUpdateOwnProfile` is a split-write: `prisma.user.update`
  for `displayUsername`/`image` + `prisma.userProfile.upsert` for `bio`, both
  inside `$transaction`.

**SSO contract** (all three must hold or SSO silently breaks):

1. `BETTER_AUTH_SECRET` is identical between host and lang, per-environment
   (dev secret for dev, prod secret for prod).
2. `cookiePrefix` stays default `better-auth` on both sides (no
   `advanced.cookiePrefix` override).
3. `useSecureCookies` resolves to the same value on both sides. After T12,
   lang pins it explicitly; the host derives it from `BETTER_AUTH_URL`'s
   protocol. In prod both are `https://...` → both `true` → cookie name
   `__Secure-better-auth.session_token` on both ends.

---

## 2. When to roll back

Roll back if **any** of these symptoms appear after the prod cutover and
cannot be fixed by an env-var or config patch within the agreed MTTR
(recommend ≤ 30 min):

| Symptom                                                                                                      | Likely cause                                                                                    | Roll back?                                                                |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Users cannot log in to `lang.lernu.cc` at all (stuck on lernu.cc redirect loop or "unauthorized" everywhere) | SSO contract broken (secret mismatch / cookie prefix / `useSecureCookies` asymmetry)            | **Yes** — rolling back restores lang's standalone auth immediately        |
| Users log in but lang shows them as logged-out on every page                                                 | `useSecureCookies` mismatch in prod (cookie name asymmetry, dev-bug-from-T11 recurring in prod) | **Yes** if not fixable by env update                                      |
| Profile edits or streak updates throw `Unknown argument bio` / `currentStreak` Prisma errors                 | `UserProfile` migration incomplete or `prisma generate` ran against stale schema                | **Yes** if re-running migrate + `db push` is not safe under time pressure |
| `/decks`, `/courses`, `/users/[username]`, `/settings/profile` 500 in bulk                                   | Repository split-write or flatten regression                                                    | **Yes**                                                                   |
| Sign-up / forgot-password / reset-password links land on lernu.cc but users expect lang-local auth           | **Not a regression** — this is the intended new behavior                                        | **No** — communicate the change                                           |
| Single localized page 404s or single string is untranslated                                                  | i18n key cleanup miss                                                                           | **No** — patch the locale file, do not roll back                          |

---

## 3. Pre-cutover preparation (do these BEFORE touching prod)

These are the artifacts you will need during rollback. Capturing them
before the cutover is mandatory — after the cutover the prod DB no longer
matches them.

### 3.1 Mark the boundary commit

Record the SHA of `main` immediately before the T11–T14 changeset lands.
This is the commit you will redeploy in step 6.1.

```bash
# In learn-languages/, on main, BEFORE merging T11–T14:
git log -1 --format="%H %s" > /tmp/lang-pre-consumer-boundary.txt
cat /tmp/lang-pre-consumer-boundary.txt
# Example: 9c5956390b52fd98df9b66c64e396ef72856526f feat(explain): survive panel close…
```

If the T11–T14 work was delivered as a single squashed merge, this is the
parent of the squash commit. If delivered as a feature branch with multiple
commits, record the merge-base.

### 3.2 Capture a prod DB dump (pre-migration state)

This is the artefact step 6.2 restores. It must be captured **before** the
T1 `migrate-schemas.sql` runs against prod, and it must include the `public`
schema in its pre-migration form (single `public.user` table with
`bio`/`currentStreak`/`longestStreak`/`lastActiveDate` columns, all auth
tables in `public`, no `auth`/`learn-languages`/`learn-together` schemas,
no `user_profile` table, no `authevent` table).

```bash
# From a host with prod DB access:
pg_dump \
  --no-owner --no-privileges \
  --format=plain \
  --file=prod-backup-pre-migration.sql \
  "$PROD_DATABASE_URL"

# Verify the dump contains the pre-migration shape:
grep -c 'CREATE TABLE public."user"'    prod-backup-pre-migration.sql  # expect 1
grep -c 'CREATE TABLE public.session'   prod-backup-pre-migration.sql  # expect 1
grep -c '"currentStreak" integer'       prod-backup-pre-migration.sql  # expect ≥1 (in public.user)
grep -c 'CREATE SCHEMA auth'            prod-backup-pre-migration.sql  # expect 0
```

Store the dump somewhere durable (off-database, e.g. S3 / Vercel Blob /
encrypted volume). The dev equivalent checked into the repo is
`scripts/db/dev-backup-pre-migration.sql` — its structure is the contract
the prod dump must match.

### 3.3 Record current env vars

Screenshot or paste the **current** (pre-cutover) values of these lang Vercel
env vars — you will need to restore some of them during rollback:

```
DATABASE_URL              # prod DB URL (does not change across cutover)
BETTER_AUTH_SECRET        # the lang-standalone secret, BEFORE aligning with host
BETTER_AUTH_URL           # likely https://lang.lernu.cc
ADMIN_PASSWORD
ADMIN_JWT_SECRET
NODE_ENV=production
NEXT_PUBLIC_BASE_URL      # set NEXT_PUBLIC_BASE_URL=https://lang.lernu.cc post-cutover
NEXT_PUBLIC_LERNU_ORIGIN  # set to https://lernu.cc post-cutover
# SMTP_* will be REMOVED post-cutover; capture their current values for rollback
SMTP_HOST SMTP_PORT SMTP_SECURE SMTP_USER SMTP_PASSWORD SMTP_FROM
```

### 3.4 Smoke baseline (capture for diff after cutover)

Hit these lang URLs from a logged-in browser session and save the HTTP
statuses + a screenshot each. After cutover you will re-hit them; after
rollback you will confirm they return to these baselines.

```
GET /                         (portal)
GET /decks                    (authed)
GET /courses                  (public)
GET /settings/profile         (authed)
GET /users/<username>         (public)
POST /api/auth/get-session    (authed — disappears after cutover, reappears after rollback)
```

---

## 4. Production cutover procedure

Order matters. Do NOT run the DB migration before the host is live, and do
NOT deploy lang consumer code before the DB migration is complete.

### 4.1 Deploy the host (`learn-everything`)

The host must be live and serving `/api/auth/*` on `https://lernu.cc` BEFORE
lang consumer code ships, otherwise lang users have nowhere to log in.

1. Deploy `learn-everything` to Vercel prod.
2. Verify `GET https://lernu.cc/api/auth/ok` → `{"ok":true}`.
3. Verify `BETTER_AUTH_SECRET` on the host equals the secret you are about
   to set on lang.
4. Verify `BETTER_AUTH_URL=https://lernu.cc` on the host (so
   `useSecureCookies` derives `true` and the cookie name is
   `__Secure-better-auth.session_token`).

### 4.2 Run the DB migration against prod

```bash
# Pull the latest migrate-schemas.sql from main:
curl -fsSL https://raw.githubusercontent.com/GoddoNebianU/learn-languages/main/scripts/db/migrate-schemas.sql \
  -o /tmp/migrate-schemas.sql

# Dry-run / read it first. Then:
psql -v ON_ERROR_STOP=1 "$PROD_DATABASE_URL" -f /tmp/migrate-schemas.sql
```

The script is idempotent (every mutating step probes first), so a partial
failure can be re-run after fixing the cause. Confirm:

```sql
SELECT schemaname FROM pg_tables WHERE tablename='user';          -- expect 'auth'
SELECT schemaname FROM pg_tables WHERE tablename='user_profile';  -- expect 'learn-languages'
SELECT count(*) FROM information_schema.columns
  WHERE table_schema='auth' AND table_name='user'
    AND column_name IN ('bio','currentStreak','longestStreak','lastActiveDate');  -- expect 0
SELECT count(*) FROM information_schema.columns
  WHERE table_schema='learn-languages' AND table_name='user_profile'
    AND column_name IN ('bio','currentStreak','longestStreak','lastActiveDate');  -- expect 4
```

### 4.3 Run lang's drift guard against the migrated prod DB

```bash
# From learn-languages/:
DATABASE_URL="$PROD_DATABASE_URL" pnpm lint:auth-schema-drift
```

Must exit 0. If it exits 1, do NOT proceed — the migration is incomplete or
the schema mirror in `prisma/schema.prisma` has drifted. Diagnose via the
single-line report the guard prints.

### 4.4 Deploy lang consumer code

1. Merge the T11–T14 changeset to `main`.
2. Set the lang Vercel env vars for consumer mode:
   - `BETTER_AUTH_SECRET` → must equal the host's secret (same value)
   - `BETTER_AUTH_URL=https://lang.lernu.cc`
   - `NEXT_PUBLIC_BASE_URL=https://lang.lernu.cc` (required for SSO redirect
     back to the lang subdomain — `auth-redirect.loginRedirectUrl` reads it)
   - `NEXT_PUBLIC_LERNU_ORIGIN=https://lernu.cc`
   - `NODE_ENV=production`
   - **Remove** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
     `SMTP_PASSWORD`, `SMTP_FROM` (lang no longer sends email; SMTP lives on
     the host). Keep them in your pre-cutover record (§3.3) for rollback.
3. Deploy. The Vercel build will run `pnpm build` + Husky `pre-commit` is
   skipped on Vercel but `pnpm lint:auth-schema-drift` should be wired as a
   CI gate (see `package.json` scripts).

### 4.5 Post-cutover verification (do all 8 before declaring success)

1. `GET https://lernu.cc/api/auth/ok` → `200 {"ok":true}`.
2. Browser: log in at `https://lernu.cc/login` → redirected back to a lang
   URL → lang navbar shows logged-in user.
3. Browser DevTools: `better-auth.session_token` cookie exists with
   `Domain=.lernu.cc`, `__Secure-` prefixed (prod), `HttpOnly`, `SameSite=Lax`.
4. Browser: edit profile at `https://lang.lernu.cc/settings/profile` → psql
   confirms `auth.user.displayUsername` updated AND
   `learn-languages.user_profile.bio` updated (split-write). Streak update
   (complete a lesson) writes `learn-languages.user_profile.currentStreak`.
5. Browser: visit `https://lang.lernu.cc/users/<username>` → renders the
   user's `displayUsername` (from `auth.user`) and `bio` (from
   `user_profile`) on the same page (cross-schema read).
6. Browser: `https://lang.lernu.cc/decks` and `/courses` load without error.
7. Sign out at lang → redirected to `https://lernu.cc/logout` → cookie
   cleared → return to lang → logged-out state.
8. `GET https://lang.lernu.cc/api/auth/get-session` → `404` (route deleted
   by T13 — this is the expected new state, not a regression).

If any check fails and cannot be fixed in-line within MTTR, proceed to §5.

---

## 5. Rollback procedure

Rollback has three independent layers; run them in the order below. Total
expected downtime: 5–15 minutes if all artefacts are staged (§3).

### 5.1 Roll back lang code (Vercel redeploy)

**Option A — promote a previous deployment (fastest, recommended):**

```bash
# Install/update Vercel CLI, then from learn-languages/:
vercel ls --prod                       # find the most recent pre-cutover deployment
vercel promote <pre-cutover-deployment-url> --prod --yes
```

The promoted deployment is the last build that ran against the pre-cutover
code. This is the fastest path because no rebuild is needed.

**Option B — redeploy the boundary commit (cleaner, slower):**

```bash
# Boundary SHA captured in §3.1:
git checkout <boundary-sha>
vercel --prod                          # builds and deploys the rolled-back code
git checkout main                      # return to consumer code on main
```

**Option C — revert the merge commit (if you also want the rollback in git history):**

```bash
git revert -m 1 <merge-commit-sha>     # creates a revert commit on main
git push origin main                   # Vercel auto-deploys the revert
```

Pick one. After the redeploy, lang is back to standalone auth: it has its
own `/api/auth/*` route, its own login/signup/forgot-password pages, its own
SMTP. **SSO from `lernu.cc` is broken at this point** (lang ignores the
host's cookie — it expects its own) — see §5.4.

### 5.2 Restore the prod DB to pre-migration state

Use the dump captured in §3.2. The migration is NOT reversible by a "down"
script (T1's `migrate-schemas.sql` only goes forward), so a full dump
restore is the supported path.

```bash
# Option A — pg_restore from a custom-format dump (if you used -Fc in §3.2):
pg_restore --clean --if-exists --no-owner --no-privileges \
  -d "$PROD_DATABASE_URL" \
  prod-backup-pre-migration.dump

# Option B — psql from a plain SQL dump (matches the dev artefact's format):
psql -v ON_ERROR_STOP=1 "$PROD_DATABASE_URL" -f prod-backup-pre-migration.sql
```

After restore, verify the pre-migration shape:

```sql
SELECT count(*) FROM pg_namespace WHERE nspname IN ('auth','learn-languages');  -- expect 0
SELECT count(*) FROM information_schema.columns
  WHERE table_schema='public' AND table_name='user'
    AND column_name IN ('bio','currentStreak','longestStreak','lastActiveDate');  -- expect 4
SELECT count(*) FROM information_schema.columns
  WHERE table_schema='public' AND table_name='user_profile';  -- expect 0 (table absent)
```

**Warning — data loss boundary:** any signup, profile edit, or learning
activity that happened BETWEEN the cutover and the rollback will be lost
because it landed in the new schema shape (`auth.user` without business
columns + `user_profile`) and the restore overwrites it with the
pre-cutover snapshot. If this data matters, dump those rows out of the
new-shape tables and re-apply them to the restored `public.user` before
re-enabling traffic. For most consumer-mode-detective rollbacks (SSO
broken, nobody could log in) there is no new data to preserve.

### 5.3 Restore lang env vars

In Vercel, restore the env vars captured in §3.3:

- `BETTER_AUTH_SECRET` → lang's pre-cutover standalone secret (NOT the host
  secret). SSO is disabled; lang signs its own cookies again.
- Restore `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
  `SMTP_PASSWORD`, `SMTP_FROM` — lang is sending its own email again
  (verification, reset password, etc.).
- `BETTER_AUTH_URL=https://lang.lernu.cc` (unchanged).
- `NEXT_PUBLIC_BASE_URL` and `NEXT_PUBLIC_LERNU_ORIGIN` can stay or revert;
  they are no-ops once consumer code is rolled back.
- Redeploy (env var changes require a redeploy on Vercel).

### 5.4 Post-rollback SSO state — important

After rollback, lang is standalone again. The implication users will see:

| User action                       | Behavior                                                           |
| --------------------------------- | ------------------------------------------------------------------ |
| Visit `lernu.cc` and log in       | Host issues cookie; lang does NOT recognise it                     |
| Visit `lang.lernu.cc`             | Lang shows logged-out state (its own auth, no shared session)      |
| Click a "sign in" link on lang    | Lands on lang's local `/login` (restored), not on `lernu.cc/login` |
| Sign up / forgot-password on lang | Works locally via lang's restored email + pages                    |

This is the expected post-rollback state. Communicate to users that
cross-subdomain SSO is suspended until the consumer-mode issues are
resolved and the cutover is re-attempted. The host (`lernu.cc`) continues
to work independently.

### 5.5 Post-rollback verification

Re-run §3.4 against the rolled-back lang. Specifically:

1. `GET https://lang.lernu.cc/api/auth/get-session` → `200 null` (route
   exists again, returns null when unauthenticated — not a 404).
2. `POST https://lang.lernu.cc/api/auth/sign-up/email` with a test user →
   `200` + verification email sent (SMTP restored).
3. Browser: log in directly on lang → success → cookie name
   `__Secure-better-auth.session_token` with `Domain=lang.lernu.cc` (NOT
   `.lernu.cc` — lang signs its own cookies again).
4. `psql` confirms `public.user.bio`, `public.user.currentStreak`, etc. are
   present and editable again (single-table write, no `user_profile`).

---

## 6. Pitfalls and gotchas

These are the sharp edges that have bitten prior waves (see the learnings
notepad entries referenced inline). Read before any cutover or rollback.

1. **Cookie-name asymmetry silently breaks SSO.** `better-auth` derives
   `useSecureCookies` from `BETTER_AUTH_URL`'s protocol. If host is
   `https://...` (→ cookie name `__Secure-better-auth.session_token`) and
   consumer is `http://...` (→ `better-auth.session_token`), the consumer
   looks for a cookie name the host never set. T12 fixed this for lang by
   pinning `useSecureCookies: NODE_ENV === "production"`. If you roll back
   ONLY lang (not the host) and then re-attempt cutover, the consumer
   secret + cookiePrefix + useSecureCookies triple must be re-verified. See
   `learnings.md` T11 §"cookie 名 `__Secure-` 前缀不对称" and T12.

2. **Consumer `prisma db push` drops host-owned auth tables.** Every auth
   schema table that the consumer does not mirror in `prisma/schema.prisma`
   gets DROPped by the consumer's `db push`. T3 added a guard
   (`scripts/lint/check-auth-schema-drift.ts`) that detects both column
   drift AND table-existence drift. If you re-attempt cutover after adding
   any new host-owned auth table (e.g. an OAuth provider table), the
   consumer schema mirror MUST be updated first, or the guard will exit 1
   and block the push. See `learnings.md` T3 补强.

3. **`displayUsername` is `username()` plugin identity, not a lang business
   field.** It lives on `auth.user`, paired with `username`. Do NOT move it
   to `user_profile` — the plugin's `databaseHooks.user.create.before`
   writes it unconditionally, and a Prisma client that does not know about
   the column will throw `PrismaClientValidationError` on signup. See
   `learnings.md` "displayUsername 归属终判".

4. **Subdomain cannot delete parent-domain cookie.** lang's `signOutAction`
   is two-step on purpose: `auth.api.signOut` (invalidate DB row) then
   `redirect("https://lernu.cc/logout")` (host clears the `.lernu.cc`
   cookie). If you "simplify" signOut to one step, users will see "logout
   doesn't work" because the DB row is gone but the browser cookie survives
   and the host re-mints a session on next request. See RFC 6265 §5.3 step 11. After rollback this two-step code is gone, so this pitfall is
   rolled-back-safe.

5. **`migrate-schemas.sql` is forward-only.** There is no
   `unmigrate-schemas.sql`. Rollback DB state via dump restore (§5.2), not
   via a hand-written "move tables back to public" script — the inbound FK
   graph (13 inbound FKs on `auth.user`, see T1 evidence §13) makes manual
   reversal error-prone.

6. **Enum types do not move with `SET SCHEMA`.** `CardType` and `Visibility`
   stay in `public` even after the migration, declared `@@schema("public")`
   in Prisma. The pre-migration dump captures them in `public`. A rollback
   that only restores `user`/`session`/etc. tables without the enums will
   break deck/card queries. Always restore the full dump.

7. **Vercel env var changes require a redeploy.** Changing `BETTER_AUTH_SECRET`
   in the Vercel dashboard does not affect running deployments. After
   changing any env var (especially during §5.3), trigger a redeploy or the
   old code keeps using the old secret.

8. **`pnpm update @goddonebianu/design-system` is not part of this rollback.**
   The shared UI package is consumed via git URL `#main` and is independent
   of the auth/SO refactor. Do not bump the design-system ref during a
   consumer rollback — it adds an unrelated failure surface.

---

## 7. Quick reference — verification checklist

**Pre-cutover (§3):**

- [ ] Boundary commit SHA recorded
- [ ] Prod DB dump captured + structurally verified (pre-migration shape)
- [ ] Pre-cutover env vars screenshotted (especially SMTP\_\* and the old BETTER_AUTH_SECRET)
- [ ] Pre-cutover smoke baselines captured (HTTP statuses + screenshots)

**Cutover (§4):**

- [ ] Host deployed and `/api/auth/ok` returns 200
- [ ] DB migration run; post-migration column assertions pass
- [ ] `pnpm lint:auth-schema-drift` exits 0 against migrated prod DB
- [ ] Lang consumer code deployed with env vars set (secret aligned, SMTP removed)
- [ ] All 8 post-cutover checks pass (§4.5)

**Rollback (§5), if triggered:**

- [ ] Lang code redeployed to boundary commit (Vercel promote / redeploy / revert)
- [ ] Prod DB restored from pre-migration dump + assertions pass
- [ ] Lang env vars restored (standalone secret + SMTP\_\* restored)
- [ ] Lang redeployed after env var changes
- [ ] Post-rollback checks pass (§5.5): standalone login works, cookie domain is `lang.lernu.cc`, single-table writes confirmed
- [ ] Users notified that cross-subdomain SSO is suspended until re-cutover
