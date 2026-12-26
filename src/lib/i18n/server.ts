import "server-only";
import { cookies } from "next/headers";
import {
  getTmdbLanguageForLocale,
  isSupportedLocale,
  LOCALE_COOKIE_NAME,
  LOCALE_META,
  MESSAGES,
  type Locale,
  type UiMessages,
} from "./messages";

export async function getServerLocale(): Promise<Locale> {
  try {
    const store = await cookies();
    const raw = store.get(LOCALE_COOKIE_NAME)?.value;
    if (isSupportedLocale(raw)) return raw;
  } catch {
    // Ignore when called outside a request context
  }
  return "en";
}

export async function getServerI18n(): Promise<{
  locale: Locale;
  dir: "ltr" | "rtl";
  tmdbLanguage: string;
  t: UiMessages;
}> {
  const locale = await getServerLocale();
  return {
    locale,
    dir: LOCALE_META[locale].dir,
    tmdbLanguage: getTmdbLanguageForLocale(locale),
    t: MESSAGES[locale],
  };
}
