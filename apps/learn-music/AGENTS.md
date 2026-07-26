# PROJECT KNOWLEDGE BASE

**Generated:** 2026-07-27T00:00:00+08:00
**Branch:** main

## OVERVIEW

Music learning tools (ear training + pitch detection). React 19 + TypeScript + Next.js 16 (App Router) + Tailwind CSS v4. Bilingual (EN/ZH) via next-intl. Zustand v5 for the single global store. Deployed on Vercel.

## STRUCTURE

```
app/
├── globals.css                # @import "tailwindcss" + body styles (font-family: mono)
└── [locale]/                  # next-intl locale segment (en | zh)
    ├── layout.tsx             # Root layout: NextIntlClientProvider + <Toaster/> + generateStaticParams
    ├── page.tsx               # / — landing page (server component, getTranslations)
    ├── pitch-echo/page.tsx    # /pitch-echo — mic pitch detection + falling notes ("use client")
    ├── pitch-practice/page.tsx # /pitch-practice — ear training quiz
    └── recorder/page.tsx      # /recorder — recorder fingering chart + audio playback
src/
├── middleware.ts              # next-intl middleware (locale negotiation, matcher excludes api/_next/static)
├── globalStore.ts             # Zustand (single store, currently dbThreshold)
├── i18n/
│   ├── routing.ts             # defineRouting: locales ["en","zh"], defaultLocale "en", exports Locale type
│   ├── navigation.ts          # createNavigation(routing) → Link, redirect, usePathname, useRouter, getPathname
│   └── request.ts             # getRequestConfig: resolves locale → import messages/<locale>.json
├── lib/                       # All business logic — see src/lib/AGENTS.md
│   ├── audio.ts               # playRandomKey — harmonics + ADSR synthesis
│   ├── canvas.ts              # mCanvasDraw (mic), aCanvasDraw (audio file)
│   ├── config.ts              # CANVAS_WIDTH/HEIGHT, key counts, DEFAULT_SONG_URL, START_Y_M
│   ├── piano.ts               # PIANO_KEYS (88-key A0–C8), PianoKey, getKeyByFreq
│   ├── recorderData.ts        # Recorder note/key/solfege mappings
│   ├── useMicPitch.ts         # Hook: mic → real-time pitch via pitchy
│   ├── useAudioFilePitch.ts   # Hook: audio URL → offline pitch extraction
   └── cn.ts                   # clsx + tailwind-merge (project-wide)
└── components/
    ├── Piano.tsx              # Responsive piano keyboard (flex layout)
    ├── MyCanvas.tsx           # Canvas wrapper (fixed resolution, CSS scales display)
    ├── AccuracyForm.tsx       # 7-column accuracy grid with progress bars
    ├── RecorderFingering.tsx  # CSS sprite cropper for recorder fingering chart
    └── LanguageSwitcher.tsx   # EN / 中文 toggle (every page header)
messages/
├── en.json                    # English — namespaces: home, common, pitchEcho, pitchPractice, recorder, langSwitch
└── zh.json                    # Chinese
```

## WHERE TO LOOK

| Task                              | Location                                         | Notes                                                                                                |
| --------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Change audio playback/sound       | `src/lib/audio.ts`                               | `playRandomKey` — harmonics + ADSR envelope                                                          |
| Change piano key range            | `src/lib/config.ts` + `src/lib/audio.ts`         | `MIN_KEY_INDEX`, `MAX_KEY_INDEX`, `PRACTICE_RANGE`                                                   |
| Change canvas drawing             | `src/lib/canvas.ts`                              | `mCanvasDraw` (mic), `aCanvasDraw` (audio file)                                                      |
| Add new page                      | `app/[locale]/<segment>/page.tsx`                | Server page: `setRequestLocale` + `getTranslations`; client page: `"use client"` + `useTranslations` |
| Add new locale                    | `src/i18n/routing.ts` + `messages/<locale>.json` | Add code to `locales` array, create message file, update `LanguageSwitcher` LANGUAGES                |
| Change global state               | `src/globalStore.ts`                             | Zustand — currently only `dbThreshold`                                                               |
| Change piano visualization        | `src/components/Piano.tsx`                       | Responsive flex layout, aligns with canvas                                                           |
| Change accuracy display           | `src/components/AccuracyForm.tsx`                | 7-column grid with progress bars                                                                     |
| Change recorder fingering display | `src/components/RecorderFingering.tsx`           | CSS sprite cropping from `public/recorder/zhifa.png`                                                 |
| Change recorder note/key data     | `src/lib/recorderData.ts`                        | Note indexes, solfege mappings, sprite constants                                                     |
| Add/modify translations           | `messages/{en,zh}.json`                          | Key structure: `home.*`, `common.*`, `pitchEcho.*`, `pitchPractice.*`, `recorder.*`, `langSwitch.*`  |
| Change locale routing config      | `src/i18n/routing.ts`                            | `defineRouting` — locales, defaultLocale                                                             |
| Change language switcher          | `src/components/LanguageSwitcher.tsx`            | Uses `useRouter().replace(pathname, {locale})` from `@/i18n/navigation`                              |
| Change middleware matcher         | `src/middleware.ts`                              | next-intl `createMiddleware(routing)`                                                                |

## CODE MAP

| Symbol                     | Type  | Location                       | Role                                            |
| -------------------------- | ----- | ------------------------------ | ----------------------------------------------- |
| `playRandomKey`            | const | `src/lib/audio.ts`             | Audio synthesis with harmonics + ADSR           |
| `PRACTICE_RANGE`           | const | `src/lib/audio.ts`             | IIFE generating note names C5–C6                |
| `mCanvasDraw`              | fn    | `src/lib/canvas.ts`            | Mic pitch → falling blocks canvas render        |
| `aCanvasDraw`              | fn    | `src/lib/canvas.ts`            | Audio file → falling blocks canvas render       |
| `getKeyByFreq`             | fn    | `src/lib/piano.ts`             | Binary search key lookup by frequency           |
| `PIANO_KEYS`               | const | `src/lib/piano.ts`             | 88-key array (A0–C8)                            |
| `PianoKey`                 | iface | `src/lib/piano.ts`             | Key shape: index, frequency, names, accidental  |
| `useMicPitch`              | fn    | `src/lib/useMicPitch.ts`       | Hook: mic → real-time pitch via pitchy          |
| `useAudioFilePitch`        | fn    | `src/lib/useAudioFilePitch.ts` | Hook: audio URL → offline pitch extraction      |
| `getNoteIndexForKey`       | fn    | `src/lib/recorderData.ts`      | Recorder key → note index                       |
| `getSolfegeForKey`         | fn    | `src/lib/recorderData.ts`      | Recorder key → solfege name                     |
| `getFrequencyForNoteIndex` | fn    | `src/lib/recorderData.ts`      | Note index → frequency (A4-based MIDI)          |
| `cn()`                     | fn    | `src/lib/cn.ts`                | clsx + tailwind-merge (project-wide)            |
| `useGlobalStore`           | const | `src/globalStore.ts`           | Zustand store (dbThreshold + setter)            |
| `routing`                  | const | `src/i18n/routing.ts`          | next-intl routing definition (locales, default) |
| `AppRouterExports`         | obj   | `src/i18n/navigation.ts`       | Link, redirect, usePathname, useRouter          |

## CONVENTIONS

- **cn()** from `src/lib/cn.ts` — clsx + tailwind-merge. Use for all conditional classes.
- **Default exports** for page components, **named exports** for lib utilities and small components.
- **next-intl i18n**: `useTranslations('Namespace')` in client components; `getTranslations('Namespace')` in server components. Every server page must call `setRequestLocale(locale)` first to enable static rendering. No `useTranslation()` (that was react-i18next).
- **Locale routing**: URL carries the locale (`/en/...`, `/zh/...`). Use `Link`, `useRouter`, `usePathname` from `@/i18n/navigation` (NOT from `next/link` / `next/navigation`) so the locale segment is preserved. Switch locale via `router.replace(pathname, { locale: next })`.
- **3-color rule**: theme (gray-800), background (white/gray-100), accent only on primary actions.
- **App-style layout**: `min-h-screen` + `h-14 border-b` header + `max-w-2xl mx-auto` content, no card wrapping.
- **Tailwind CSS v4** via `@import "tailwindcss"` in `app/globals.css` — no tailwind.config file needed.
- **React Compiler** enabled via `reactCompiler: true` in `next.config.ts` — do NOT hand-write `useMemo`/`useCallback`/`memo()`.
- **No `as any`**, no `@ts-ignore` — enforced by eslint (`eslint-config-next` + typescript-eslint).
- **All user-visible text** must use `t()` from `useTranslations()` / `getTranslations()` — no hardcoded Chinese/English in components.
- **LanguageSwitcher** in every page header (right side).
- **Hooks in lib/** — `useMicPitch`, `useAudioFilePitch` live alongside pure utilities, no separate `hooks/` dir.
- **Path alias** `@/*` → `./src/*` (tsconfig paths).
- **Error handling**: `async/await` + try/catch, or `.then().catch()` — never naked `.then()` without `.catch()`.

## ANTI-PATTERNS (THIS PROJECT)

- Do NOT use fixed pixel widths for Piano/Canvas — must be responsive (flex-1 + CSS width:100%).
- Do NOT use gradient backgrounds or glass-morphism — flat white/gray only.
- Do NOT add color beyond 3-color rule without explicit approval.
- Do NOT wrap page content in card components — app-style flat layout.
  > **Note:** The anti-card / 3-color-rule / no-gradient doctrine is inherited from the Vite era. It will be revised to a card/shadow aesthetic after the project consumes `@lernu/design-system`. Blocked on publish-scope decision (npm scope `@lernu` vs `@goddonebianu`) — see root AGENTS.md「共享资源」.
- Do NOT hardcode user-visible strings — use i18n `t()` keys instead.
- Do NOT hand-write `useMemo` / `useCallback` / `memo()` — React Compiler handles memoization.
- Do NOT import from `next/link` or `next/navigation` for locale-aware navigation — use `@/i18n/navigation`.
- Do NOT import `chart.js` or `regression` — dead `FittingCurve.tsx` has been deleted; these deps are gone.

## COMMANDS

```bash
pnpm dev            # next dev — dev server
pnpm build          # next build — production build
pnpm start          # next start — serve production build
pnpm lint           # eslint
pnpm lint:max-lines # check file length limits (scripts/lint/check-file-length.ts)
pnpm lint:i18n      # find unused i18n keys (--check mode)
pnpm format         # prettier --check .
pnpm format:fix     # prettier --write .
```

Husky `pre-commit` runs `lint-staged` (eslint on `*.{ts,tsx}`, prettier --check on `*.{ts,tsx,css,json,md}`).

## NOTES

- `pitchy` library handles mic pitch detection — see `src/lib/useMicPitch.ts`.
- Canvas internal resolution is fixed (`CANVAS_WIDTH`/`CANVAS_HEIGHT` in config.ts), CSS scales display.
- `sonner` toast library mounted globally via `<Toaster position="top-center" />` in `app/[locale]/layout.tsx`.
- Audio synthesis uses multi-harmonic oscillators (triangle + sine overtones) with ADSR envelope.
- No tests exist in this project (no framework installed, no test scripts).
- No CI/CD pipeline configured for this repo (no `.github/workflows`); deployment is via Vercel dashboard.
- Locale lives in the URL path (`/en`, `/zh`), negotiated by `src/middleware.ts` (next-intl). No `localStorage` key for language anymore (was `language` under react-i18next).
- `app/globals.css` hardcodes `font-family: mono` on body (not using Tailwind font utility).
- next-intl `generateStaticParams` in `app/[locale]/layout.tsx` returns both locales — both are statically prerendered.
