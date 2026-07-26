# PROJECT KNOWLEDGE BASE

**Generated:** 2026-06-01T00:00:00+08:00
**Commit:** 478fdbf
**Branch:** main

## OVERVIEW

Music learning tools (ear training + pitch detection). React 19 + TypeScript + Vite + Tailwind CSS v4. Bilingual (EN/ZH) via react-i18next.

## STRUCTURE

```
src/
├── main.tsx              # Router entry (React Router v7) + i18n init + Toaster
├── index.css             # Tailwind import + body styles
├── globalStore.ts         # Zustand (single store, currently dbThreshold)
├── i18n/                  # react-i18next config + locale JSONs
│   ├── index.ts          # i18next init, browser lang detection (localStorage → navigator)
│   └── locales/
│       ├── en.json       # English
│       └── zh.json       # Chinese
├── lib/                   # All business logic — see src/lib/AGENTS.md
├── components/            # UI components
│   ├── Piano.tsx          # Responsive piano keyboard (flex layout)
│   ├── MyCanvas.tsx       # Canvas wrapper (fixed resolution, CSS scales display)
│   ├── AccuracyForm.tsx   # 7-column accuracy grid with progress bars
│   ├── RecorderFingering.tsx # CSS sprite cropper for recorder fingering chart
│   ├── LanguageSwitcher.tsx # EN / 中文 toggle (every page header)
│   └── FittingCurve.tsx   # DEAD CODE — unused, do not reference
└── pages/
    ├── HomePage.tsx       # / — landing page with tool links
    ├── PitchEchoPage.tsx  # /pitch-echo — mic pitch detection + falling notes
    ├── PitchPracticePage.tsx # /pitch-practice — ear training quiz
    └── RecorderPage.tsx   # /recorder — recorder fingering chart + audio playback
```

## WHERE TO LOOK

| Task                              | Location                                        | Notes                                                                               |
| --------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| Change audio playback/sound       | `src/lib/audio.ts`                              | `playRandomKey` — harmonics + ADSR envelope                                         |
| Change piano key range            | `src/lib/config.ts`                             | `MIN_KEY_INDEX`, `MAX_KEY_INDEX`, `PRACTICE_RANGE` in audio.ts                      |
| Change canvas drawing             | `src/lib/canvas.ts`                             | `mCanvasDraw` (mic), `aCanvasDraw` (audio file)                                     |
| Add new page                      | `src/pages/*.tsx` + add `<Route>` in `main.tsx` | All static imports, no lazy loading                                                 |
| Change global state               | `src/globalStore.ts`                            | Zustand — currently only `dbThreshold`                                              |
| Change piano visualization        | `src/components/Piano.tsx`                      | Responsive flex layout, aligns with canvas                                          |
| Change accuracy display           | `src/components/AccuracyForm.tsx`               | 7-column grid with progress bars                                                    |
| Change recorder fingering display | `src/components/RecorderFingering.tsx`          | CSS sprite cropping from `public/recorder/zhifa.png`                                |
| Change recorder note/key data     | `src/lib/recorderData.ts`                       | Note indexes, solfege mappings, sprite constants                                    |
| Add/modify translations           | `src/i18n/locales/{en,zh}.json`                 | Key structure: `home.*`, `common.*`, `pitchEcho.*`, `pitchPractice.*`, `recorder.*` |
| Change language detection         | `src/i18n/index.ts`                             | Order: localStorage key `language` → navigator                                      |
| Change language switcher          | `src/components/LanguageSwitcher.tsx`           | EN/中文 buttons in every page header                                                |

## CODE MAP

| Symbol                     | Type  | Location                         | Refs              | Role                                           |
| -------------------------- | ----- | -------------------------------- | ----------------- | ---------------------------------------------- |
| `playRandomKey`            | const | `src/lib/audio.ts:121`           | 1 (self+internal) | Audio synthesis with harmonics + ADSR          |
| `PRACTICE_RANGE`           | const | `src/lib/audio.ts:64`            | 5 (internal)      | IIFE generating note names C5–C6               |
| `mCanvasDraw`              | fn    | `src/lib/canvas.ts:34`           | 2                 | Mic pitch → falling blocks canvas render       |
| `aCanvasDraw`              | fn    | `src/lib/canvas.ts:128`          | 2                 | Audio file → falling blocks canvas render      |
| `getKeyByFreq`             | fn    | `src/lib/piano.ts:164`           | 2                 | Binary search key lookup by frequency          |
| `PIANO_KEYS`               | const | `src/lib/piano.ts:106`           | 1                 | 88-key array (A0–C8)                           |
| `PianoKey`                 | iface | `src/lib/piano.ts:93`            | —                 | Key shape: index, frequency, names, accidental |
| `useMicPitch`              | fn    | `src/lib/useMicPitch.ts:11`      | 2                 | Hook: mic → real-time pitch via pitchy         |
| `useAudioFilePitch`        | fn    | `src/lib/useAudioFilePitch.ts:5` | 2                 | Hook: audio URL → offline pitch extraction     |
| `getNoteIndexForKey`       | fn    | `src/lib/recorderData.ts:114`    | 2                 | Recorder key → note index                      |
| `getSolfegeForKey`         | fn    | `src/lib/recorderData.ts:125`    | 2                 | Recorder key → solfege name                    |
| `getFrequencyForNoteIndex` | fn    | `src/lib/recorderData.ts:92`     | 2                 | Note index → frequency (A4-based MIDI)         |
| `cn()`                     | fn    | `src/lib/cn.ts`                  | 5                 | clsx + tailwind-merge (project-wide)           |
| `useGlobalStore`           | const | `src/globalStore.ts:8`           | 3                 | Zustand store (dbThreshold + setter)           |

## CONVENTIONS

- **cn()** from `src/lib/cn.ts` — clsx + tailwind-merge. Use for all conditional classes.
- **Default exports** for page components, **named exports** for lib utilities and small components
- **3-color rule**: theme (gray-800), background (white/gray-100), accent only on primary actions
- **App-style layout**: `min-h-screen` + `h-14 border-b` header + `max-w-2xl mx-auto` content, no card wrapping
- **Tailwind CSS v4** via `@tailwindcss/vite` — no tailwind.config file needed
- **React Compiler** enabled via `babel-plugin-react-compiler` in vite.config.ts
- **No `as any`**, no `@ts-ignore` — enforced by eslint (typescript-eslint recommended)
- **All user-visible text** must use `t()` from `useTranslation()` — no hardcoded Chinese/English in components
- **LanguageSwitcher** in every page header (between back button and right side)
- **No App.tsx** — routing defined directly in `main.tsx`, pages render without wrapper
- **Hooks in lib/** — `useMicPitch`, `useAudioFilePitch` live alongside pure utilities, no separate `hooks/` dir
- **ES2022 target**, strict mode, `verbatimModuleSyntax`, `erasableSyntaxOnly` in tsconfig

## ANTI-PATTERNS (THIS PROJECT)

- Do NOT use fixed pixel widths for Piano/Canvas — must be responsive (flex-1 + CSS width:100%)
- Do NOT use gradient backgrounds or glass-morphism — flat white/gray only
- Do NOT add color beyond 3-color rule without explicit approval
- Do NOT wrap page content in card components — app-style flat layout
- Do NOT hardcode user-visible strings — use i18n `t()` keys instead
- Do NOT reference `FittingCurve.tsx` — it is dead code pending removal
- Do NOT import `chart.js` or `regression` — only used by dead FittingCurve.tsx

## COMMANDS

```bash
pnpm dev        # dev server
npm run build   # tsc -b && vite build
npm run lint    # eslint
```

## NOTES

- `pitchy` library handles mic pitch detection — see `src/lib/useMicPitch.ts`
- Canvas internal resolution is fixed (`CANVAS_WIDTH`/`CANVAS_HEIGHT` in config.ts), CSS scales display
- `sonner` toast library available globally via `<Toaster>` in main.tsx
- Audio synthesis uses multi-harmonic oscillators (triangle + sine overtones) with ADSR envelope
- `FittingCurve.tsx` is dead code — `chart.js` and `regression` deps exist only for it
- `useMicPitch.ts:70` has a `console.log(pitch)` debug leak — should be removed
- No tests exist in this project (no framework installed, no test scripts)
- No CI/CD pipeline configured (no `.github/workflows`, no Makefile)
- i18n language persists in `localStorage` key `"language"`; falls back to browser `navigator.language`; defaults to English
- `index.css` hardcodes `font-family: mono` on body (not using Tailwind font utility)
