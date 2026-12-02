export interface SiteTheme {
  id: string;
  accent: string;
  ink: string;
}

const STORAGE_KEY = "fluxclip.theme";

export function applySiteTheme(theme: SiteTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--color-accent", theme.accent);
  root.style.setProperty("--color-accent-ink", theme.ink);
  root.style.setProperty("--color-ring", theme.accent);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    window.dispatchEvent(new CustomEvent("fluxclip:theme", { detail: theme }));
  } catch {}
}

export function loadSiteTheme(): SiteTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SiteTheme>;
    if (parsed.id && parsed.accent && parsed.ink) {
      return { id: parsed.id, accent: parsed.accent, ink: parsed.ink };
    }
  } catch {}
  return null;
}
