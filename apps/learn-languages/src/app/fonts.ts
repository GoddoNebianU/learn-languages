/**
 * App-level font loaders.
 *
 * `ugFont` loads Noto Naskh Arabic (variable weight) as a bundled,
 * subset, preloaded fallback for Old Uyghur (Arabic-script) text. The
 * family is exposed via the `--font-ug-loaded` CSS variable on the
 * subtree where `ugFont.variable` is applied.
 *
 * In `globals.css` we map it into the Tailwind v4 `@theme` as
 * `--font-ug`, which generates the `font-ug` utility. The full family
 * chain (`UKIJ Tuz Tom`, `Alkatip Tor`, `Scheherazade New`, `Amiri`)
 * puts system-installed Uyghur fonts first so users on Uyghur-locale
 * OSes get the better local font; everyone else falls back to the
 * bundled Noto Naskh Arabic.
 *
 * The same `NotoNaskhArabic-VariableFont_wght.ttf` is also used (via a
 * separate `localFont()` call) by the flashcard component — kept
 * separate so each site subtree can opt in independently.
 */

import localFont from "next/font/local";

export const ugFont = localFont({
  src: "../../public/fonts/NotoNaskhArabic-VariableFont_wght.ttf",
  variable: "--font-ug-loaded",
  display: "swap",
});
