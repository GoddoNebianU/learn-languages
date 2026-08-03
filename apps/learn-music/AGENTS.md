# LEARN-MUSIC · 学音乐

## OVERVIEW

Music learning tools (ear training + pitch detection). React 19 + TypeScript + Next.js 16 (App Router) + Tailwind CSS v4. 8-language i18n via next-intl (en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE; cookie-based, no URL locale segment — same architecture as learn-everything / learn-languages). Zustand v5 for the single global store. Consumes `@goddonebianu/design-system` for UI primitives (card/shadow aesthetic). Docker compose deployment (service `learn-music`, subdomain `music.lernu.cc`).

## STRUCTURE

```
app/
├── globals.css                # @import "tailwindcss" + body styles (font-family: mono)
├── layout.tsx                 # Root layout: NextIntlClientProvider + <Toaster/> + getLocale/getMessages
├── page.tsx                   # / — landing page (server component, getTranslations)
├── pitch-echo/page.tsx        # /pitch-echo — mic pitch detection + falling notes ("use client")
├── pitch-practice/page.tsx    # /pitch-practice — ear training quiz
└── recorder/page.tsx          # /recorder — recorder fingering chart + audio playback
proxy.ts                       # Cookie-based locale detection (Accept-Language → locale cookie)
src/
├── config/
│   └── i18n.ts                # SUPPORTED_LOCALES (8 locales) + DEFAULT_LOCALE
├── globalStore.ts             # Zustand (single store, currently dbThreshold)
├── i18n/
│   └── request.ts             # getRequestConfig: reads locale cookie → import messages/<locale>.json
├── lib/                       # All business logic — see src/lib/AGENTS.md
│   ├── audio.ts               # playRandomKey — harmonics + ADSR synthesis
│   ├── canvas.ts              # mCanvasDraw (mic), aCanvasDraw (audio file)
│   ├── config.ts              # CANVAS_WIDTH/HEIGHT, key counts, DEFAULT_SONG_URL, START_Y_M
│   ├── piano.ts               # PIANO_KEYS (88-key A0–C8), PianoKey, getKeyByFreq
│   ├── recorderData.ts        # Recorder note/key/solfege mappings
│   ├── useMicPitch.ts         # Hook: mic → real-time pitch via pitchy
│   ├── useAudioFilePitch.ts   # Hook: audio URL → offline pitch extraction
│   ├── recorderSolfege.ts     # recorder solfège mapping (used by RecorderFingering)
│   ├── math.ts                # emaStep, smoothPitchBuffer and other math utils
│   └── utils.ts               # delay and other generic utils
└── components/
    ├── Piano.tsx              # Responsive piano keyboard (flex layout) — specialized, NOT a design-system primitive
    ├── MyCanvas.tsx           # Canvas wrapper (fixed resolution, CSS scales display) — specialized
    ├── AccuracyForm.tsx       # 7-column accuracy grid with progress bars — specialized
    ├── RecorderFingering.tsx  # CSS sprite cropper for recorder fingering chart — specialized
    └── LanguageSwitcher.tsx   # Dropdown menu (all 8 locales, every page header) — sets locale cookie + window.location.reload
messages/
├── en-US.json                 # English — namespaces: navbar, home, common, pitchEcho, pitchPractice, recorder, shared
├── zh-CN.json                 # Chinese
├── ug-CN.json                 # Uyghur (RTL Arabic script; uses bundled Noto Naskh font via .font-ug)
├── eo.json                    # Esperanto
├── fr-FR.json                 # French
├── es-ES.json                 # Spanish
├── it-IT.json                 # Italian
└── de-DE.json                 # German
```

## WHERE TO LOOK

| Task                              | Location                                        | Notes                                                                                                                                                             |
| --------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change audio playback/sound       | `src/lib/audio.ts`                              | `playRandomKey` — harmonics + ADSR envelope                                                                                                                       |
| Change piano key range            | `src/lib/config.ts` + `src/lib/audio.ts`        | `MIN_KEY_INDEX`, `MAX_KEY_INDEX`, `PRACTICE_RANGE`                                                                                                                |
| Change canvas drawing             | `src/lib/canvas.ts`                             | `mCanvasDraw` (mic), `aCanvasDraw` (audio file)                                                                                                                   |
| Add new page                      | `app/<segment>/page.tsx`                        | Server page: `getTranslations`; client page: `"use client"` + `useTranslations`                                                                                   |
| Add new locale                    | `src/config/i18n.ts` + `messages/<locale>.json` | Add code to `SUPPORTED_LOCALES`, create message file (mirror all namespaces from `en-US.json`), add native label to `LanguageSwitcher`'s static `languages` array |
| Change global state               | `src/globalStore.ts`                            | Zustand — currently only `dbThreshold`                                                                                                                            |
| Change piano visualization        | `src/components/Piano.tsx`                      | Responsive flex layout, aligns with canvas                                                                                                                        |
| Change accuracy display           | `src/components/AccuracyForm.tsx`               | 7-column grid with progress bars                                                                                                                                  |
| Change recorder fingering display | `src/components/RecorderFingering.tsx`          | CSS sprite cropping from `public/recorder/zhifa.png`                                                                                                              |
| Change recorder note/key data     | `src/lib/recorderData.ts`                       | Note indexes, solfege mappings, sprite constants                                                                                                                  |
| Add/modify translations           | `messages/*.json`                               | Key structure: `navbar.*`, `home.*`, `common.*`, `pitchEcho.*`, `pitchPractice.*`, `recorder.*`, `shared.*`                                                       |
| Change locale config              | `src/config/i18n.ts`                            | `SUPPORTED_LOCALES`, `DEFAULT_LOCALE`                                                                                                                             |
| Change language switcher          | `src/components/LanguageSwitcher.tsx`           | Dropdown menu; sets `locale` cookie + `window.location.reload()`                                                                                                  |
| Change proxy matcher              | `proxy.ts` (root)                               | Custom cookie-based locale detection (Next.js 16 `proxy.ts`)                                                                                                      |
| Run i18n lint                     | `pnpm lint:i18n`                                | AST-based dead-key + translation completeness check (scripts/lint/find-unused-i18n-keys.ts)                                                                       |

## CONVENTIONS

- **`@goddonebianu/design-system` 组件库（card/shadow 美学）**: 通用 UI 元素（按钮、卡片、容器、表单控件等）一律使用包内原语，禁重写本地等价物。Subpath 导入（`@goddonebianu/design-system/button`），禁 barrel 聚合导入。
- **Card/shadow 布局**: 每页内容区用 `<Card>` 包裹（`variant="default"` 默认带 `shadow-xl`）；首页工具入口用 `<Card>` 网格 + hover 上浮 + `hover:shadow-primary`；header 用 `<Container>` + `shadow-sm` + `bg-card`；页面外层背景用 `bg-background-secondary`（让 card 浮起来）。
- **专业化组件不动**: Piano / MyCanvas / AccuracyForm / RecorderFingering 是业务特化的布局/绘图，不替换为 design-system 原语；它们可作为 `<Card>` 的子元素。
- **Button 用法**: 按钮统一用 `<Button variant=... size=...>`，variants: `default` / `secondary` / `outline` / `ghost` / `destructive` / `link`。需要链接用 `<Button asChild><Link>...</Link></Button>`（Button `asChild` 用 Radix Slot 合并 className 到 `<a>`）。`<Button leftIcon>` 仅在非 `asChild` 模式下生效。
- **IconButton 用法**: 纯图标按钮（删除/清空等）用 `<IconButton icon={...} tone="muted|danger" />`。需链接导航时不能用 IconButton（无 `asChild`），改用 `<Button asChild variant="ghost" size="sm">` + Link。
- **cn()** imported from `@goddonebianu/design-system/cn` — clsx + tailwind-merge。Use for all conditional classes.
- **Default exports** for page components, **named exports** for lib utilities and small components.
- **next-intl i18n (cookie-based, 8 locales)**: Locale resolved from `locale` cookie (set by `proxy.ts` from Accept-Language on first visit, covering zh/fr/es/it/de/ug/eo families). `useTranslations('Namespace')` in client components; `getTranslations('Namespace')` in server components. No URL locale segment — standard `next/link` for navigation. Locale switching via `LanguageSwitcher` dropdown sets cookie + `window.location.reload()`. Uyghur (ug-CN) uses bundled Noto Naskh Arabic font via `.font-ug` utility (mirrors learn-languages' setup).
- **Container 用法**: 内容宽度约束用 `<Container size="2xl" padding="sm">`（工具页 + 首页统一宽度）。
- **Tailwind CSS v4** via `@import "tailwindcss"` in `app/globals.css`. `@source "../node_modules/@goddonebianu/design-system/src"` + `@import "@goddonebianu/design-system/tokens.css"` 已配（扫描包内 class + 注入语义 token）。
- **React Compiler** enabled via `reactCompiler: true` in `next.config.ts` — do NOT hand-write `useMemo`/`useCallback`/`memo()`.
- **No `as any`**, no `@ts-ignore` — enforced by eslint (`eslint-config-next` + typescript-eslint).
- **All user-visible text** must use `t()` from `useTranslations()` / `getTranslations()` — no hardcoded Chinese/English in components.
- **LanguageSwitcher** in every page header (right side) — dropdown menu built on `@goddonebianu/design-system/dropdown-menu` with 8 locale items (native names). Sets `locale` cookie client-side + `window.location.reload()`.
- **Hooks in lib/** — `useMicPitch`, `useAudioFilePitch` live alongside pure utilities, no separate `hooks/` dir.
- **Path alias** `@/*` → `./src/*` (tsconfig paths).
- **Error handling**: `async/await` + try/catch, or `.then().catch()` — never naked `.then()` without `.catch()`.

## ANTI-PATTERNS (THIS PROJECT)

- Do NOT use fixed pixel widths for Piano/Canvas — must be responsive (flex-1 + CSS width:100%).
- Do NOT duplicate a `@goddonebianu/design-system` primitive as a local component — import the primitive (subpath import, no barrel).
- Do NOT replace specialized components (Piano / MyCanvas / AccuracyForm / RecorderFingering) with design-system primitives — they encode domain-specific layout/drawing logic.
- Do NOT use `<Button leftIcon={...}>` together with `asChild` — `asChild` mode does not render the `leftIcon` wrapper; place the icon inside the child element instead (e.g. `<Button asChild><Link><Icon/>{text}</Link></Button>`).
- Do NOT hardcode user-visible strings — use i18n `t()` keys instead.
- Do NOT hand-write `useMemo` / `useCallback` / `memo()` — React Compiler handles memoization.
- Do NOT add new i18n keys to one locale without adding to ALL `SUPPORTED_LOCALES` — `lint:i18n` enforces translation completeness (missing keys and empty placeholders always fail, never baselined).

## COMMANDS

```bash
pnpm dev            # next dev — dev server
pnpm build          # next build — production build
pnpm start          # next start — serve production build
pnpm lint           # eslint
pnpm lint:max-lines # check file length limits (scripts/lint/check-file-length.ts)
pnpm lint:i18n      # AST-based i18n dead-key + translation completeness check (--check mode)
pnpm format         # prettier --check .
pnpm format:fix     # prettier --write .
```

Husky `pre-commit` runs `lint-staged` (root `.lintstagedrc.json`: `prettier --write` on `*.{ts,tsx,css,json,md}`; eslint is NOT in pre-commit — run `pnpm lint` separately).

## 环境配置

learn-music **不读取任何 `process.env.*`**（已验证）。无 `src/lib/env.ts`、无 zod 校验、无 `BETTER_AUTH_*` / `DATABASE_URL` / `CRON_SECRET` 等运行时依赖。`apps/learn-music/Dockerfile` 只有 `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`，构建与运行均不消费任何业务环境变量——`next build` 与 standalone server 不需要环境变量。

## NOTES

- `pitchy` library handles mic pitch detection — see `src/lib/useMicPitch.ts`.
- Canvas internal resolution is fixed (`CANVAS_WIDTH`/`CANVAS_HEIGHT` in config.ts), CSS scales display.
- `sonner` toast library mounted globally via `<Toaster position="top-center" />` in `app/layout.tsx`.
- Audio synthesis uses multi-harmonic oscillators (triangle + sine overtones) with ADSR envelope.
- No tests exist in this project (no framework installed, no test scripts).
- Deployment is via Docker compose (root `docker-compose.yml`, service `learn-music`); see root `AGENTS.md` for the full runbook. No `.github/workflows` CI pipeline.
- Locale is cookie-based (no URL segment). `proxy.ts` detects from Accept-Language on first visit (covering zh/fr/es/it/de/ug/eo families) and sets `locale` cookie. Switching via `LanguageSwitcher` dropdown updates cookie + `window.location.reload()`.
- `app/globals.css` hardcodes `font-family: mono` on body (not using Tailwind font utility).
- i18n lint (`pnpm lint:i18n`) uses AST-based analysis (`scripts/lint/i18n/ast-analyzer.ts`) — detects dead keys, missing translations, empty placeholders, dynamic key sites. Baseline for known-unused keys at `scripts/lint/i18n-unused-baseline.json`.
