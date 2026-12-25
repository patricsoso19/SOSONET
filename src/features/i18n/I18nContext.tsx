"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  detectLocaleFromLanguageTag,
  LOCALE_META,
  MESSAGES,
  type Locale,
  type UiMessages,
} from "@/lib/i18n/messages";

const STORAGE_KEY = "sosonet.locale";
const listeners = new Set<() => void>();

function readLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && saved in MESSAGES) return saved as Locale;
    return detectLocaleFromLanguageTag(window.navigator.language);
  } catch {
    return "en";
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

interface I18nContextValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: UiMessages;
  setLocale: (next: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribe, readLocale, (): Locale => "en");
  const dir = LOCALE_META[locale].dir;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = next;
    document.documentElement.dir = LOCALE_META[next].dir;
    for (const listener of listeners) listener();
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, dir, t: MESSAGES[locale], setLocale }),
    [locale, dir, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
