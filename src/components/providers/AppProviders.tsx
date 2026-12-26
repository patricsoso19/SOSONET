"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AuthProvider } from "@/features/auth/AuthContext";
import { I18nProvider } from "@/features/i18n/I18nContext";
import { LibraryProvider } from "@/features/library/LibraryContext";
import { THEME_STORAGE_KEY, type Locale } from "@/lib/i18n/messages";

type Theme = "dark" | "light";

const themeListeners = new Set<() => void>();

function readTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (next: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside AppProviders");
  }
  return ctx;
}

export function AppProviders({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  const theme = useSyncExternalStore(subscribeTheme, readTheme, (): Theme => "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.classList.toggle("dark", next === "dark");
    for (const listener of themeListeners) listener();
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    setTheme(next);
  }, [setTheme]);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialLocale={initialLocale}>
        <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
          <AuthProvider>
            <LibraryProvider>{children}</LibraryProvider>
          </AuthProvider>
        </ThemeContext.Provider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
