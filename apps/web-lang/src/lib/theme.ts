import themes from "@/ui/themes.json";
export { themes };

const key = "theme-preset";
export function selectedTheme() {
  const id = localStorage.getItem(key);
  return themes.find((theme) => theme.id === id) ?? themes[0]!;
}

export function applyTheme(theme: (typeof themes)[number]) {
  for (const [shade, color] of Object.entries(theme.colors)) {
    document.documentElement.style.setProperty(`--primary-${shade}`, color);
  }
  localStorage.setItem(key, theme.id);
  return theme;
}
