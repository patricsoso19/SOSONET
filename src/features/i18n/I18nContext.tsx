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
import { useRouter } from "next/navigation";
import {
  detectLocaleFromLanguageTag,
  isSupportedLocale,
  LOCALE_COOKIE_NAME,
  LOCALE_META,
  LOCALE_STORAGE_KEY,
  MESSAGES,
  type Locale,
  type UiMessages,
} from "@/lib/i18n/messages";

const listeners = new Set<() => void>();

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${LOCALE_COOKIE_NAME}=`));
    const value = match?.split("=")[1];
    if (value && isSupportedLocale(decodeURIComponent(value))) {
      return decodeURIComponent(value) as Locale;
    }
  } catch {
    // Ignore cookie errors
  }
  return null;
}

function writeCookieLocale(locale: Locale) {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie errors
  }
}

function readLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(saved)) return saved;
    const cookieLocale = readCookieLocale();
    if (cookieLocale) return cookieLocale;
    return detectLocaleFromLanguageTag(window.navigator.language);
  } catch {
    return "en";
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCALE_STORAGE_KEY) callback();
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

export function I18nProvider({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const router = useRouter();
  const locale = useSyncExternalStore(
    subscribe,
    readLocale,
    (): Locale => initialLocale,
  );
  const dir = LOCALE_META[locale].dir;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    writeCookieLocale(locale);
  }, [locale, dir]);

  const setLocale = useCallback(
    (next: Locale) => {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      writeCookieLocale(next);
      document.documentElement.lang = next;
      document.documentElement.dir = LOCALE_META[next].dir;
      for (const listener of listeners) listener();
      router.refresh();
    },
    [router],
  );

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
