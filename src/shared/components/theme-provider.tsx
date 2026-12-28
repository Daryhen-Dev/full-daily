"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME_ID,
  DEFAULT_THEME_MODE,
  VALID_THEME_IDS,
  type ThemeId,
  type ThemeMode,
} from "@/shared/lib/themes";

const STORAGE_THEME_KEY = "fd_theme";
const STORAGE_MODE_KEY = "fd_mode";

interface ThemeContextValue {
  theme: ThemeId;
  mode: ThemeMode;
  setTheme: (theme: ThemeId) => void;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyDomTheme(theme: ThemeId, mode: ThemeMode) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", mode === "dark");
}

function readInitialTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
  if (saved && VALID_THEME_IDS.has(saved)) {
    return saved as ThemeId;
  }
  return DEFAULT_THEME_ID;
}

function readInitialMode(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_THEME_MODE;
  const saved = window.localStorage.getItem(STORAGE_MODE_KEY);
  if (saved === "dark" || saved === "light") {
    return saved;
  }
  return DEFAULT_THEME_MODE;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(readInitialTheme);
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode);

  useEffect(() => {
    applyDomTheme(theme, mode);
  }, [theme, mode]);

  const setTheme = useCallback((nextTheme: ThemeId) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, nextTheme);
    } catch {}
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    try {
      window.localStorage.setItem(STORAGE_MODE_KEY, nextMode);
    } catch {}
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_MODE_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, mode, setTheme, setMode, toggleMode }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
