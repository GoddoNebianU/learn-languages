# PROJECT KNOWLEDGE BASE

**Generated:** 2026-07-27T00:00:00+08:00
**Branch:** main

## OVERVIEW

Music learning tools (ear training + pitch detection). React 19 + TypeScript + Next.js 16 (App Router) + Tailwind CSS v4. Bilingual (EN/ZH) via next-intl. Zustand v5 for the single global store. Consumes `@goddonebianu/design-system` for UI primitives (card/shadow aesthetic — same as learn-languages). Deployed on Vercel.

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
│   ├── math.ts                # emaStep and other math utils
│   ├── utils.ts               # delay and other generic utils
│   └── cn.ts                  # clsx + tailwind-merge (project-local fallback; design-system ships its own)
└── components/
    ├── Piano.tsx              # Responsive piano keyboard (flex layout) — specialized, NOT a design-system primitive
    ├── MyCanvas.tsx           # Canvas wrapper (fixed resolution, CSS scales display) — specialized
    ├── AccuracyForm.tsx       # 7-column accuracy grid with progress bars — specialized
    ├── RecorderFingering.tsx  # CSS sprite cropper for recorder fingering chart — specialized
    └── LanguageSwitcher.tsx   # EN / 中文 toggle (every page header) — built on design-system <Button>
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

- **`@goddonebianu/design-system` 组件库（card/shadow 美学）**: 通用 UI 元素（按钮、卡片、容器、表单控件等）一律使用包内原语，禁重写本地等价物。Subpath 导入（`@goddonebianu/design-system/button`），禁 barrel 聚合导入。
- **Card/shadow 布局**: 每页内容区用 `<Card>` 包裹（`variant="default"` 默认带 `shadow-xl`）；首页工具入口用 `<Card>` 网格 + hover 上浮 + `hover:shadow-primary`；header 用 `<Container>` + `shadow-sm` + `bg-card`；页面外层背景用 `bg-background-secondary`（让 card 浮起来）。
- **专业化组件不动**: Piano / MyCanvas / AccuracyForm / RecorderFingering 是业务特化的布局/绘图，不替换为 design-system 原语；它们可作为 `<Card>` 的子元素。
- **Button 用法**: 按钮统一用 `<Button variant=... size=...>`，variants: `default` / `secondary` / `outline` / `ghost` / `destructive` / `link`。需要 locale 感知的链接用 `<Button asChild><Link>...</Link></Button>`（Button `asChild` 用 Radix Slot 合并 className 到 `<a>`）。`<Button leftIcon>` 仅在非 `asChild` 模式下生效。
- **IconButton 用法**: 纯图标按钮（无路由的删除/清空等）用 `<IconButton icon={...} tone="muted|danger" />`。需 locale 感知导航时不能用 IconButton（无 `asChild`），改用 `<Button asChild variant="ghost" size="sm">` + Link。
- **cn()** from `src/lib/cn.ts` — clsx + tailwind-merge。Use for all conditional classes.
- **Default exports** for page components, **named exports** for lib utilities and small components.
- **next-intl i18n**: `useTranslations('Namespace')` in client components; `getTranslations('Namespace')` in server components. Every server page must call `setRequestLocale(locale)` first to enable static rendering. No `useTranslation()` (that was react-i18next).
- **Locale routing**: URL carries the locale (`/en/...`, `/zh/...`). Use `Link`, `useRouter`, `usePathname` from `@/i18n/navigation` (NOT from `next/link` / `next/navigation`) so the locale segment is preserved. Switch locale via `router.replace(pathname, { locale: next })`.
- **Container 用法**: 内容宽度约束用 `<Container size="2xl" padding="sm">`（工具页 + 首页统一宽度）。
- **Tailwind CSS v4** via `@import "tailwindcss"` in `app/globals.css`. `@source "@goddonebianu/design-system"` + `@import "@goddonebianu/design-system/tokens.css"` 已配（扫描包内 class + 注入语义 token）。
- **React Compiler** enabled via `reactCompiler: true` in `next.config.ts` — do NOT hand-write `useMemo`/`useCallback`/`memo()`.
- **No `as any`**, no `@ts-ignore` — enforced by eslint (`eslint-config-next` + typescript-eslint).
- **All user-visible text** must use `t()` from `useTranslations()` / `getTranslations()` — no hardcoded Chinese/English in components.
- **LanguageSwitcher** in every page header (right side) — built on `<Button variant="ghost" size="sm" selected=...>`.
- **Hooks in lib/** — `useMicPitch`, `useAudioFilePitch` live alongside pure utilities, no separate `hooks/` dir.
- **Path alias** `@/*` → `./src/*` (tsconfig paths).
- **Error handling**: `async/await` + try/catch, or `.then().catch()` — never naked `.then()` without `.catch()`.

## ANTI-PATTERNS (THIS PROJECT)

- Do NOT use fixed pixel widths for Piano/Canvas — must be responsive (flex-1 + CSS width:100%).
- Do NOT duplicate a `@goddonebianu/design-system` primitive as a local component — import the primitive (subpath import, no barrel).
- Do NOT replace specialized components (Piano / MyCanvas / AccuracyForm / RecorderFingering) with design-system primitives — they encode domain-specific layout/drawing logic.
- Do NOT use `<Button leftIcon={...}>` together with `asChild` — `asChild` mode does not render the `leftIcon` wrapper; place the icon inside the child element instead (e.g. `<Button asChild><Link><Icon/>{text}</Link></Button>`).
- Do NOT use `<IconButton>` for locale-aware navigation — it renders a `<button>` without `asChild`/`href`. Use `<Button asChild variant="ghost">` + next-intl `<Link>` instead.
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
