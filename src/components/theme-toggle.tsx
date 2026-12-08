"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { DEFAULT_THEME, THEME_COOKIE, type Theme } from "@/lib/theme/shared";

const ThemeContext = createContext<Theme>(DEFAULT_THEME);

export function ThemeProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

function persist(theme: Theme) {
  // Cookie: damit der Server beim nächsten Aufruf direkt im richtigen Modus rendert (kein Flackern)
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  try {
    localStorage.setItem(THEME_COOKIE, theme);
  } catch {
    /* localStorage nicht verfügbar – Cookie reicht */
  }
}

export function ThemeToggle() {
  const initial = useContext(ThemeContext);
  const [theme, setTheme] = useState<Theme>(initial);
  const { t } = useI18n();
  const next: Theme = theme === "dark" ? "light" : "dark";

  const toggle = () => {
    document.documentElement.classList.toggle("dark", next === "dark");
    persist(next);
    setTheme(next);
  };

  const label = next === "dark" ? t.theme.toDark : t.theme.toLight;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-300 transition hover:border-slate-700 hover:bg-slate-800"
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
