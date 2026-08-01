# learn-together — learnings

Operational lessons, gotchas, and non-obvious mechanics discovered while
building learn-together. Append-only. Newest at the bottom.

---

## T18 — thin better-auth consumer + SSO + app shell

### 1. better-auth session cookies are SIGNED — `token.base64hmac`, not the raw token

The single biggest gotcha of this task. `auth.api.getSession` does NOT look up
the raw session token from the cookie. better-auth (via `better-call`'s
`crypto.mjs`) stores the session as a **signed cookie**: the cookie value is
`${rawToken}.${signature}` where:

- `signature = base64( HMAC-SHA256(secret_utf8_bytes, rawToken_utf8_bytes) )`
  — **standard base64 WITH padding** (44 chars for the 32-byte SHA-256
  output), NOT base64url-nopad. `better-call/context.mjs:getSignedCookie`
  rejects any signature that isn't exactly 44 chars and doesn't end with `=`.
- The whole `${token}.${signature}` is then `encodeURIComponent`'d when set
  (see `signCookieValue`). Cookie parsers decode it back on read, so sending
  the raw form works too.

The DB `session.token` column stores the **raw** token (32 chars in our case).
So you cannot feed `session.token` straight into a `Cookie:` header for a
mechanism-level SSO test — you must sign it first with the same secret.

Takeaway for any future SSO / curl / test work: to mint a valid session cookie
for a shared-DB consumer, replicate `signCookieValue`:

```ts
import { createHmac } from "node:crypto";
const sig = createHmac("sha256", secret).update(token).digest("base64"); // 44 chars, padded
const cookieValue = encodeURIComponent(`${token}.${sig}`);
```

Note this is distinct from the **cookie-cache** signing in
`better-auth/dist/cookies/index.mjs` (line ~105), which uses
`createHMAC("SHA-256", "base64urlnopad")` over a JSON payload — that's the
optional `session_data` cookie, not the authoritative `session_token` cookie.
Two different signers in the same library; don't confuse them.

### 2. `useSecureCookies` MUST be pinned to `NODE_ENV === "production"` on every consumer

This is the T12 lesson, now re-confirmed for together. better-auth derives
`useSecureCookies` from `BETTER_AUTH_URL`'s protocol by default. The auth host
(learn-everything) serves http in dev (`BETTER_AUTH_URL=http://localhost:3000`
→ derives **false** → plain cookie name `better-auth.session_token`). A consumer
that serves https in dev (e.g. via experimental-https) would derive **true** →
`__Secure-better-auth.session_token`, and then could not read the host's
plain-named cookie. Pinning `useSecureCookies: NODE_ENV === "production"` on
every consumer forces the plain name in dev, aligning with the host. Lang and
together both pin this; the host lets better-auth derive (it's the source of
truth on the name).

### 3. The thin consumer needs NO `/api/auth/[...all]` HTTP route handler

learn-languages (the reference consumer) has no better-auth route handler, and
neither does together. `auth.api.getSession({ headers: await headers() })`
reads the cookie directly from the request headers and validates against the
DB — it never round-trips through the HTTP auth handler. The only auth HTTP
surface lives on the host (lernu.cc). Consumers are pure session-readers;
logout is a redirect to the host's `/logout` (only the host can clear the
`.lernu.cc` cookie it set).

### 4. `getCurrentUserId` here has no single-user dev fallback

Unlike learn-languages (`NEXT_PUBLIC_AUTH_MODE === "single"` → returns a
hardcoded dev userId), together always goes through `auth.api.getSession`.
There is no single-user dev mode in this project. Route guards use
`getCurrentUserId() === null → redirect(loginRedirectUrl(path))`; server
actions use `requireUserId()` → returns `UNAUTHORIZED_RESULT` on null.

### 5. Dev SSO browser-flow vs mechanism-level test

Full browser SSO across `localhost:3000`/`3002` does NOT work out of the box
(cookies don't cross ports and `.lernu.cc` cross-subdomain domain is wrong for
localhost). The reliable dev verification is **mechanism-level**: sign the raw
DB token with the shared secret (lesson #1), send it as the cookie to the
together dev server, and confirm the Navbar renders the logged-in state
(username span + `/logout` button). This isolates the three SSO requirements —
same secret, same DB, aligned cookie name — without needing the host running
or a real browser. Verified: signed-cookie request → `<span>goddonebianu</span>`

- logout button; no-cookie request → `/login?redirect=…together…` button.

### 6. `loginRedirectUrl` needs the host origin overridable for dev

`src/lib/auth-redirect.ts` defaults `NEXT_PUBLIC_LERNU_ORIGIN` to
`https://lernu.cc` (correct for prod) but together's `.env` sets it to
`http://localhost:3000` so dev login redirects land on the local
learn-everything host. The redirect target (`APP_ORIGIN`) reuses
`NEXT_PUBLIC_BASE_URL` so the return URL is an absolute `*.lernu.cc` URL the
host's safe-redirect accepts (`getSafeSubdomainRedirectPath` only permits
sibling subdomains).

---

## T19 — room module three-layer (CRUD + lifecycle)

### 1. The first business module pulls up four pieces of shared infra that lang has and together didn't

`src/lib/action-result.ts` shipped minimal in T18 with a comment that "Wave 5
room/sync actions will grow this with `withActionErrorHandling` /
`forbiddenResult`." T19 is that Wave 5 task, so it had to add them. But the HOF
needs `ExpectedError` + `errorMessage` (`src/lib/errors.ts`) and a Winston
`createLogger` (`src/lib/logger/`) — neither existed in together yet, and the
deck blueprint's service/repository call `createLogger` everywhere. So the real
prerequisite chain for any `action→service→repository` module here is:
`errors.ts` → `logger/` → `action-result.ts` HOF → `utils/validate.ts`
(`generateValidator`, also missing) → then the module. All four were mirrored
verbatim from lang so the discipline and call sites read identically across
repos. Future Wave 5-6 modules (sync T21, check-in T23) inherit them for free.

### 2. Pure functions under test must have ZERO transitive imports of env/db/auth

`src/lib/env.ts` runs `envSchema.parse(...)` at module load and throws if
`DATABASE_URL` / `BETTER_AUTH_SECRET` are unset. Any file that transitively
imports it (via `@/lib/db` → prisma → adapter, or `@/lib/auth`) will crash a
vitest run in CI where those vars are absent. So the unit-tested pure
functions (`validateSchedule`, `hashPassword`, `verifyPassword`,
`canCallerLeaveRoom`) live in `room-service-dto.ts`, which imports ONLY
`bcryptjs` and `@/config/app` (itself a pure constants file with no imports).
The test imports `./room-service-dto` and stays DB/env-free. This is the rule
for every future pure-fn test in this repo.

### 3. vitest needs a config here (lang gets away without one)

lang has `.test.ts` files but NO `vitest.config.ts` — its tests import only via
relative paths, so vitest's defaults resolve everything. together's room pure
functions import `@/config/app`, and vitest does not read `tsconfig` paths on
its own, so a `vitest.config.ts` with a manual `resolve.alias` mapping `@` →
`src` is required. Done zero-dependency (no `vite-tsconfig-paths`): the alias
points at `path.resolve(process.cwd(), "src")`. T21-T23 time-mock tests will
reuse it.

### 4. "Active room" is a Prisma filtered-relation-count query

Lobby-active = `dissolvedAt` null AND ≥1 online membership (online =
`leftAt` null AND `lastSeenAt >= now - PRESENCE_TIMEOUT_MS`). In Prisma 7 this
is one `findMany`:

```ts
where: { dissolvedAt: null, memberships: { some: { leftAt: null, lastSeenAt: { gte: cutoff } } } },
include: { _count: { select: { memberships: { where: { leftAt: null, lastSeenAt: { gte: cutoff } } } } } },
```

The `some` filters to rooms with ≥1 online member; the filtered `_count`
returns the exact online number. Reuse the same `onlineMembershipWhere(cutoff)`
fragment in `where` and in `_count` so the two stay in sync.

### 5. Immutability (name/description/passwordHash) is enforced by ABSENCE, not a guard

The spec says these fields are immutable post-creation. There is no
`repoUpdateRoom` function and no `updateRoom` action — the only write to those
columns is inside `repoCreateRoomWithOwnerMembership`. So immutability can't be
accidentally bypassed by a stray update call; adding an edit path is a
deliberate future decision (the schedule field IS editable later, in T22, via
its own dedicated repo function). `passwordHash` is hashed once with bcrypt
(`ROOM_PASSWORD_ROUNDS = 10`) at creation and only ever read thereafter.

### 6. Idempotent join over a relation with no unique constraint

`RoomMembership` has no `@@unique([roomId, userId])` (a user can have many
historical left rows). So `repoEnsureOpenMembership` must NOT blindly create:
it checks for an existing OPEN membership first (→ no-op), then the latest LEFT
row (→ reopen: clear `leftAt`/`leftReason`, refresh `joinedAt`/`lastSeenAt`),
and only creates a fresh row if neither exists. Without this ordering a
re-join would mint a second open membership and double-count presence.

### 7. The owner-leave rule is a pure guard, not buried in orchestration

`canCallerLeaveRoom(room, callerId)` is a pure function in `room-service-dto`
returning `{ allowed: false; reason }` when `room.ownerId === callerId`. It's
unit-tested directly, and `serviceLeaveRoom` calls it then throws
`ExpectedError(reason)` so `withActionErrorHandling` surfaces the message. The
business rule ("owner must transfer or dissolve first") is the testable unit;
the service just wires it to the DB. Same shape for owner-only guards on
transfer/dissolve (checked inline against `room.ownerId`).

---

## T20 — lobby page + i18n

### 1. Moving `/` into a route group `(app)` poisons `.next/types` until rebuilt

The lobby is the app home, so it lives at `app/(app)/page.tsx` (route group,
resolves to `/`). The placeholder `app/page.tsx` MUST be deleted first — two
pages resolving to `/` is a build-time route conflict. After deletion, the
stale `.next/{dev,}/types/validator.ts` still references `../../../app/page.js`
(no longer there) and `tsc --noEmit` fails with TS2307 "Cannot find module
'../../../app/page.js'". Fix: `rm -rf .next` then rebuild — the validator types
regenerate against the new `(app)/page.tsx` path. The error is a stale-cache
artifact, not a real type error in source; any future page-relocation should
expect it.

### 2. Removing the placeholder `home` namespace requires deleting it from all 8 locales

`lint:i18n --check` has an EMPTY baseline (`scripts/lint/i18n-unused-baseline.json`
is `{ "unused": [] }`). The old `home.{title,subtitle,status}` keys were used
only by the deleted placeholder page. Once the lobby took over `/` under a new
`lobby` namespace, the `home` keys became NEW unused keys → fail `--check`
("NEW unused key(s) not in baseline"). So the namespace swap is all-or-nothing
across all 8 `messages/*.json`: remove `home`, add `lobby`, in the same change.
Baseline stays empty — no keys are swept under it.

### 3. `react-hooks/set-state-in-effect` — reset dialog input by unmounting, not by effect

The first JoinPasswordDialog version reset its password input in
`useEffect(() => setPassword(""), [room])` (clear when a different room is
gated). ESLint flagged it (`react-hooks/set-state-in-effect`): calling setState
synchronously in an effect causes cascading renders. The idiomatic fix is the
React docs' "adjust state when a prop changes" alternative — let unmount do the
reset. Radix `Dialog` unmounts its `DialogContent` (and children) when it
closes, so moving the `<form>` + its `password` state into a child component
rendered only inside `DialogContent` means the state resets itself on every
close→reopen, with no effect. A `key={room.id}` on that child additionally
remounts it if the gated room changes while open. Same pattern applies to any
controlled dialog whose inputs should clear between opens.

### 4. Authenticated lobby smoke is DEV-MODE ONLY — `next start` rejects curl cookies

Re-confirming T18 #1/#5 for the lobby specifically: the authenticated render
can only be smoke-tested via `next dev` (NODE_ENV=development →
`useSecureCookies: false` → cookie name `better-auth.session_token`). Under
`next start` (production → `useSecureCookies: true` →
`__Secure-better-auth.session_token`), a curl request over http with a signed
cookie (raw OR url-encoded, either cookie name) does NOT authenticate —
`getCurrentUserId` returns null and the lobby 307-redirects to login; the
Navbar never shows the username. So the production server is only useful for
the UNauthenticated smoke (guard redirect). For the authenticated smoke (lobby
renders, username shows, empty-state with 0 rooms), run `next dev` and send
`Cookie: better-auth.session_token=<urlenc(token.sig)>`.

### 5. Beware the redirect-response RSC flight payload when grepping smoke-test bodies

When `redirect()` throws in the lobby Server Component, the 307 response body
is NOT empty — Next streams the RSC flight payload, which contains the
serialized component tree and i18n strings ("Study Rooms", "No active rooms
yet", "Create room", etc.). Grepping the body for those lobby strings returns
TRUE even on an unauthenticated redirect, producing a false "it rendered"
signal. The reliable auth signal is the Navbar username appearing (e.g.
`goddonebianu`) or the HTTP status (200 vs 307), not the presence of lobby
strings in the body.

### 6. German typography can silently break JSON.parse

`de-DE.json`'s `joinDialog.description` used German low/high quotes
`„{name}"`. The intended closing quote is U+201C (LEFT DOUBLE QUOTATION MARK),
but if the closing char lands as ASCII U+0022 (`"`), JSON.parse terminates the
string right after `{name}` and fails ("Expected ',' or '}' after property
value"). The opening `„` (U+201E) is fine because it isn't a JSON delimiter;
only the closing quote collides. Safer to write the exact codepoint via a node
one-liner (`\u201C`) than to hand-type curly quotes that a tool may normalize
to ASCII. Other locales dodge this with guillemets (`« »`) or CJK brackets
(`「 」`), which never collide with the JSON string delimiter.

### 7. The i18n dead-key analyzer does NOT follow a translator passed as a prop

`scripts/lint/i18n/i18n/ast-analyzer.ts` links keys by matching a literal
`X("key")` call to the nearest `useTranslations("ns")` / `getTranslations("ns")`
binding named `X` IN THE SAME function/component. It does not do inter-component
data-flow. So if a parent binds `const t = useTranslations("lobby")` and passes
it to a child as `labels`, the child's `labels("joinDialog.title")` calls are
NOT linked to `lobby.joinDialog.title` — all 8 `joinDialog.*` keys read as
unused and `lint:i18n --check` fails ("NEW unused key(s)"). This is silent
during `pnpm build`/`tsc`/`eslint` (they don't run the i18n analyzer), so the
regression only surfaces at the `lint:i18n` gate — re-run it after ANY refactor
that moves `t(...)` calls or renames the translator binding. The fix is to call
`useTranslations("lobby")` directly inside each component that needs it (the
hook is cheap and idempotent) rather than threading the translator through
props. Same rule: never rename the `useTranslations` binding away from the
single literal `t` the analyzer expects, and never build keys dynamically
(`t(varName)`) — those become "unresolved dynamic key sites" and also fail.

---

## T21 — unified sync action + lazy sweep + Cron

### 1. JS Date LOCAL-midnight arithmetic vs UTC-midnight — slot derivation must use LOCAL midnights

`Room.schedule` stores `[{ startMin, endMin }]` as **LOCAL** minute-of-day
offsets (540 = "09:00 in the host's timezone"). The first `enumerateSlots`
implementation used UTC midnights (`Math.floor(fromMs / MS_PER_DAY) *
MS_PER_DAY`) to iterate days. In a non-UTC test runner (CI is UTC, dev
machines often aren't), the LOCAL 09:00–11:00 schedule applied to a UTC
midnight lands at e.g. 17:00–19:00 LOCAL — every enumerated slot is then
outside the requested `[fromMs, toMs]` window, and auto-0 silently never
fires for users outside UTC. Fix: derive day boundaries via `new Date(ms);
setHours(0,0,0,0); .getTime()` (LOCAL midnight) and advance with `setDate(d
+1)` rather than `+= MS_PER_DAY` (the latter breaks on DST 23/25-hour
days). The pure-fn tests caught this immediately when run on a non-UTC host
— vitest runs in the host TZ, so a TZ-mismatched enumerateSlots returns
`[]` and the assertions fail loudly. Lesson: any function that converts a
LOCAL minute-of-day to a concrete Date must explicitly use LOCAL midnight
arithmetic; never `Math.floor(ms / MS_PER_DAY)`.

### 2. `shouldDissolve`'s EMPTY branch is structurally unreachable — keep it as defense

The check order is `ALREADY_DISSOLVED → OWNER_NULL → OWNER_TIMEOUT → EMPTY
→ ACTIVE`. EMPTY ("zero online members") can never fire in production:
the OWNER_TIMEOUT check requires the owner to have a fresh OPEN membership
to pass; that same membership is counted in `onlineCount`, so
`onlineCount ≥ 1` whenever EMPTY would be checked. The first test draft
tried to construct an EMPTY scenario and "passed" by actually exercising
OWNER_TIMEOUT — the test name lied about what it tested. The kept tests
explicitly document EMPTY's unreachability: a fully-stale room fires
OWNER_TIMEOUT (not EMPTY), and an owner-fresh + others-stale room stays
ACTIVE. EMPTY is retained as defensive code in case the check order ever
changes; the tests now pin the actual behavior rather than the apparent
intent.

### 3. `withActionErrorHandling<T>` casts `{success:false,message}` `as T` — required fields go missing at runtime

The HOF's catch block returns `{ success: false, message: e.message } as T`
to bypass the type system. For an action whose `T` has required fields
beyond `success`/`message` (e.g. `syncRoom`'s `roomDissolved: boolean`),
the runtime object is missing those fields — TypeScript is happy because
of the cast, but the client receives e.g. `{ success:false, message:"Failed
to sync room" }` with no `roomDissolved`. The safe convention: make any
such required field's runtime default falsy (`boolean → undefined`, treated
as false by `if (result.roomDissolved)`). For the unauthorized path,
explicitly spread the constant and add the field:
`return { ...UNAUTHORIZED_RESULT, roomDissolved: false }`. This is a
latent sharp edge in the shared action-result HOF — every action with a
non-optional non-success/message field inherits it.

### 4. Auto-0 enumeration: extend `fromMs` back one slot width to catch the "joined mid-slot" overlap

The natural call is `enumerateSlots(schedule, joinedAt, cutoff)`, filter
`isUserPresentDuringSlot`. But `enumerateSlots` filters `s >= fromMs`, so
a slot whose `start` is before `joinedAt` is excluded — even when the user
joined mid-slot and IS present (overlap `joinedAt..slotEnd`). For a user
joining at 9:55, the 09:30–10:00 slot overlaps 9:55–10:00 but starts at
9:30, so it's silently skipped and never auto-0'd. Fix: pass
`fromMs = joinedAt - SLOT_MS` (one slot width back) so the partially-
overlapping slot is enumerated; `isUserPresentDuringSlot` then correctly
filters it back out for the no-overlap case (e.g. slot ending exactly at
`joinedAt`). The pure-fn composition test in
`sync-service-dto.dissolve.test.ts` ("skips slots before the user joined")
pins this behavior.

### 5. Cron auto-0 must cap `joinedAt` at a recent cutoff or a single tick backfills months

`repoAutoZeroExpiredSlots` enumerates every 30-min slot in `[joinedAt,
now − CHECKIN_WINDOW_MS]`. For a user who joined months ago and never
checked in, that's thousands of slots — one `prisma.checkIn.create` per
slot per cron tick. The Cron caps this with
`effectiveJoinedAt = max(membership.joinedAt, now − AUTOZERO_LOOKBACK_MS)`
(24h, 48 slots worst case). The trade-off — a user offline for >24h loses
auto-0 coverage for the older slots — is acceptable: those slots represent
time they provably weren't studying, and the cap keeps each cron tick
bounded. The `AUTOZERO_LOOKBACK_MS` constant lives in `config/app.ts`
alongside the other realtime tunables so the trade-off is visible.

### 6. Race-safe room dissolve via conditional `updateMany where dissolvedAt: null`

Two concurrent syncs (or a sync + a cron tick) can both decide the room
should dissolve. Naïve `room.update({ dissolvedAt: now })` would
double-write (harmless for the column itself, but the matching
`roomMembership.updateMany where leftAt: null` would then run twice — the
second one finds 0 rows, so it's also harmless). Cleaner pattern: use
`room.updateMany({ where: { id, dissolvedAt: null }, data: { dissolvedAt:
now } })` inside a `$transaction([...])` with the membership close. The
conditional `dissolvedAt: null` makes the loser's update affect 0 rows;
combined with the membership `leftAt: null` filter, two concurrent
dissolves become one effective dissolve + one no-op. No explicit row
locking needed.

### 7. Prisma 7 `cuid()` ids are NOT time-sortable — message pagination must use `createdAt`

The spec's literal text "messages:[id>lastMessageId]" suggested a string-
comparison filter on `id`. But Prisma 7's `cuid()` generates cuid2 (random
base-N strings) — not the time-prefixed cuid1 — so `id > '...'` returns an
arbitrary subset, not "messages after this one". `repoGetMessagesAfter`
looks up the cursor message's `createdAt` and filters by `createdAt: { gt:
cursor.createdAt }` (the `@@index([roomId, createdAt])` makes this
efficient). The client still passes `lastMessageId` (it knows ids, not
timestamps); the lookup is one extra `findUnique` per sync. The literal
"id>lastMessageId" reading is a spec simplification — implement via
createdAt, not id.

### 8. Vercel Cron route needs `export const dynamic = "force-dynamic"` + `maxDuration`

A Next 16 route handler that doesn't read cookies/headers/searchParams can
be statically analyzed; the cron sweep route reads `process.env.CRON_SECRET`
and `req.headers` at request time, but Next's static-analysis pass doesn't
treat those as dynamic signals the same way. Marking the route
`export const dynamic = "force-dynamic"` is explicit and future-proofs
against Next changing its static-detection rules. `export const maxDuration
= 300` (5 min) gives the sweep headroom — `vercel.json` schedules every
1 min, so a slow tick doesn't get killed at the default 10s limit while
the next tick queues up. Vercel Cron sends `Authorization: Bearer
$CRON_SECRET` automatically; the route refuses to run if the env var is
unset (503) so a misconfigured prod deploy fails loudly rather than
silently skipping sweeps.

## T22 — 房间页三 tab + sync 循环 + Zustand

### 1. Component-scoped Zustand store must NOT use the module-level singleton

A room page mounts ONE store instance per `/rooms/[id]`. A module-level
`create(...)` store persists across navigations — going from room A to room B
reuses the SAME store, so room A's presence/messages bleed into room B until
the next sync. The fix is the vanilla `createStore` + React Context pattern:
`createStore` (from `zustand`/`zustand/vanilla`) builds the store, a
`RoomStoreProvider` creates ONE via `useState(createRoomStore)` and hands it
through context, and `useRoomStore(selector)` / `useRoomStoreApiPublic()` read
it. The sync loop reads `lastMessageId` through the vanilla API's `getState()`
inside its `setInterval` callback — the only way to read current state inside
an interval without a stale closure.

### 2. Use `useState(createRoomStore)`, NOT `useRef`, for the provider's store

The textbook Zustand provider pattern reads `storeRef.current` during render to
seed the lazy ref. `react-hooks/refs` flags that as "Cannot access refs during
render" (a warning in this repo's eslint config). `useState(() => store)` with
a lazy initializer creates the store once and keeps it stable across re-renders
(React guarantees state persistence) with NO ref-during-render. Same intent,
clean lint. Pass the factory itself (`useState(createRoomStore)`, no parens)
so React calls it lazily on the first render only.

### 3. The sync loop's `setInterval` callback MUST read state via `getState()`, not captured props

The interval is created once in `useEffect`. Any state it closes over
(`lastMessageId`) is frozen at creation — the cursor would never advance and
every tick would re-fetch the same window forever. Reading
`store.getState().lastMessageId` inside each tick always returns the current
cursor. Likewise `applySync`/`setRoomDissolved` are called via `getState()` so
the loop always dispatches through the live store, not a stale reference.

### 4. Pause the sync loop on tab hide, not just on unmount

A backgrounded tab still fires `setInterval` every 3s — pure waste (the user
isn't watching, and QPS scales with open tabs). `visibilitychange` → if
`document.hidden`, `clearInterval`; on return to focus, restart with an
immediate `tick()` + new interval. This is the difference between 1 room
× 1 tab = 0.33 QPS and N background tabs each burning 0.33 QPS.

### 5. Lobby links open rooms WITHOUT joining — the room page must ensure membership itself

`RoomCard` renders `<Link href="/rooms/[id]}">` for open rooms (crawlable,
middle-clickable), with no `joinRoom` call. But `syncRoom` throws
"You are not a member" for non-members, so the room page (Server Component)
must ensure membership before rendering: it calls `getRoomView` (returns
`isMember`), and if `!isMember` it calls `joinRoom({roomId})` for open rooms
(idempotent — `repoEnsureOpenMembership` is a no-op if already a member) or
redirects to `/` for password rooms (they must come through the password gate).
Calling a `"use server"` action directly from a Server Component is a direct
function call, not a client→server RPC — same path the lobby uses for
`getActiveRooms`.

### 6. No `updateSchedule` action exists — Settings tab renders schedule read-only

T19 (room lifecycle) never added an `updateSchedule` server action, and T22's
"不改 sync/room 模块" rule forbids adding one. The task's own fallback
("否则展示 schedule") applies: render `room.schedule` (`[{startMin,endMin}]`,
minute-of-day) as read-only time-window badges for everyone. The page parses
the raw JSON via the PURE `parseSchedule` from `sync-service-dto` (safe to
import — it touches only `@/config/app` constants, no db/auth). Reusing that
parser rather than re-writing one keeps a single schedule-shape source.

### 7. Stats need a NEW read-only module — CheckIn has no existing read path

T19/T21 wrote CheckIns (sync auto-0) but exposed no read query, and T22 must
not modify those modules. Created `src/modules/room-view/` (dto/repository/
service/action) mirroring the room/sync 3-layer discipline: `getRoomView`
(room meta + isMember + isOwner) and `getRoomStats` (recent CheckIns + count).
Both are `@public` (no in-function auth) — the room route enforces login +
membership before calling, same pattern as `getActiveRooms`. This keeps the
page calling ACTIONS, never the repo directly, and leaves T19/T21 untouched.

### 8. Optimistic chat echo advances the cursor so the server copy isn't re-delivered

On `sendMessage` success, append the message locally (sender fields pulled from
the realtime `presence` list — the sender is online, so they're in it) AND set
`lastMessageId` to the new message id. The next sync sends that id as the
cursor; `repoGetMessagesAfter` resolves it to a `createdAt` and returns only
messages AFTER it — so the just-sent message is never re-delivered, avoiding
duplicates. No optimistic echo → up to 3s delay before your own message
appears (the task's "≤3s 到达感" floor); with echo → instant.

### 9. Server-action return values preserve `Date` instances on the client

Next.js serializes server-action arguments AND return values via the RSC flight
protocol, which encodes `Date` with a header tag and reconstructs it as a real
`Date` on the client. So `message.createdAt`, `checkInDue.slotStart`,
`serverTime` arrive as `Date` objects — `Intl.DateTimeFormat(locale).format(d)`
works directly, no `new Date(string)` re-parsing. The same holds for
Server-Component → Client-Component props. Storing these Dates in Zustand is
fine.

### 10. i18n lint flags NEW unused keys as regressions — define only what you render

`lint:i18n --check` fails on any key present in `messages/*.json` but not
referenced by a literal `t("...")` call (baseline exempts pre-existing unused
keys, but NEW ones fail). I initially added `room.stats.title` and
`room.settings.owner` "for completeness" — both unused → 1 regression, build
gate fails. Define EXACTLY the keys each component calls, no speculative
extras. The check also requires all 8 locales to define the full key set with
non-empty values (no `""`/whitespace placeholders) and resolves only literal
`t("key")` calls — dynamic `t(variable)` and root-namespace
`useTranslations()` are both hard failures.

---

## T23 — check-in dialog + submit + server fallback

### 1. The check-in module is NEW (not a sync extension) but imports sync's pure helpers

The MUST NOT ("don't change sync/room module core, T19/T21 outputs") meant
submitCheckIn couldn't live inside `src/modules/sync/`. Created
`src/modules/checkin/` with the same three-layer discipline
(checkin-action / checkin-service / checkin-repository / checkin-service-dto +
checkin-action-dto). The service layer imports PURE helpers from
sync-service-dto (`parseSchedule`, `enumerateSlots`, `isUserPresentDuringSlot`)
WITHOUT modifying the sync module — same pattern T22's room-view used to import
`parseSchedule`. Importing from a sibling module is not "changing" it; the
constraint is about not editing T19/T21 files. The checkin dto layer stays
fully standalone (zero imports — no config/db/auth) so its pure validation
helpers (isValidRating, isNoteRequired, isWithinCheckInWindow, canSubmitCheckIn)
are unit-testable in isolation, mirroring the T19 #2 discipline.

### 2. P2002 catch is the idempotency primitive — not upsert

submitCheckIn races with TWO auto-0 writers at the slotEnd/now boundary: the
sync-internal auto-0 (T21 step④, fires on the caller's next sync once slotEnd
is past now−CHECKIN_WINDOW_MS) and the Cron auto-0 (fires per-minute for
offline users). The @@unique[roomId, userId, slotStart] constraint makes the
loser of any such race hit Prisma P2002. `repoCreateCheckIn` catches P2002 and
returns `{ created: false }` (idempotent no-op) rather than using upsert.
Upsert was deliberately rejected: upsert would need to decide which fields win
on conflict, and "first writer wins" (the user's explicit self-rating over a
racing auto-0) is the correct semantic — create-or-skip preserves exactly
that. The same isUniqueViolation pattern already lived in sync-repository's
repoAutoZeroExpiredSlots; checkin-repository re-declares its own copy to keep
the modules decoupled.

### 3. The 3-min countdown is derived, not effect-driven

The dialog's "close on expiry" is NOT a `useEffect` that fires setDismissed at 0. `remainingMs` is derived from a FIXED deadline
(`slotEnd + CHECKIN_WINDOW_MS`) and the extrapolated server-now, so it
monotonically decreases to 0. The `open` boolean is
`checkInDue !== null && dismissedKey !== currentKey && remainingMs > 0` —
when remainingMs hits 0, `open` flips false and Radix closes the dialog.
No setState-in-effect, no cascading renders. The actual auto-0 write is
server-side (T21 sync for online users, Cron for offline); the client
countdown is purely a UX nudge. The service re-validates the window
server-side on submit (`isWithinCheckInWindow` with the server's `now`), so a
skewed client clock that submits "in time" locally gets a window-closed error
server-side rather than a wrong write (Metis#6 — never trust the client).

### 4. react-hooks/set-state-in-effect + react-hooks/refs both flag the natural countdown implementation

The obvious countdown (ref for dismissedKey + effects for "reset form on new
slot" and "re-anchor on serverTime") trips TWO React Compiler lint rules:
reading `ref.current` during render (react-hooks/refs — `open` read
`dismissedKey.current`) and calling `setState` directly in an effect body
(react-hooks/set-state-in-effect — the form-reset and anchor effects). Fix:
(a) `dismissedKey` is `useState`, not `useRef`, because it drives the `open`
prop (render-relevant state must be state); (b) both the form-reset and the
serverTime-anchor use React's "adjust state during render" pattern
(`if (external !== tracked) { setTracked(external); setDerived(...) }`) —
https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes.
This is the canonical fix and produces zero lint warnings. The 1s local ticker
keeps its `useEffect` because `setInterval`'s callback calls setState (not the
effect body) — the standard "subscribe to a clock" shape the rule allows.
