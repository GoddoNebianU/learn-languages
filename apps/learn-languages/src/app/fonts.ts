/**
 * 应用级字体加载器。
 *
 * `ugFont` 加载 Noto Naskh Arabic（可变字重），作为老维文（阿拉伯字母文字）
 * 的打包、子集化、预加载回落字体。该字族通过 `--font-ug-loaded` CSS 变量
 * 暴露在应用了 `ugFont.variable` 的子树上。
 *
 * 在 `globals.css` 中我们把它映射进 Tailwind v4 的 `@theme`，作为
 * `--font-ug`，从而生成 `font-ug` utility。完整的字族链
 * （`UKIJ Tuz Tom`、`Alkatip Tor`、`Scheherazade New`、`Amiri`）
 * 把系统安装的维文字体放在前面，让维文 locale 系统的用户获得更好的本地字体；
 * 其他人回落到打包的 Noto Naskh Arabic。
 *
 * 同一个 `NotoNaskhArabic-VariableFont_wght.ttf` 也（通过另一次独立的
 * `localFont()` 调用）被卡片组件使用 —— 保持独立，让各站点子树可各自按需启用。
 */

import localFont from "next/font/local";

export const ugFont = localFont({
  src: "../../public/fonts/NotoNaskhArabic-VariableFont_wght.ttf",
  variable: "--font-ug-loaded",
  display: "swap",
});
