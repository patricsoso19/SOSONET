"use client";

import { Globe } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { LOCALE_META, SUPPORTED_LOCALES, type Locale } from "@/lib/i18n/messages";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();

  return (
    <label
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text-muted transition-colors hover:border-accent/40 hover:text-text ${className ?? ""}`}
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select
        aria-label="Interface language"
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="bg-transparent text-xs font-semibold text-text focus:outline-none cursor-pointer"
      >
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code} className="bg-surface text-text">
            {LOCALE_META[code].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
