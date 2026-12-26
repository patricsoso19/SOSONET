"use client";

import { Globe } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { LOCALE_META, SUPPORTED_LOCALES, type Locale } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { locale, setLocale, t } = useI18n();

  return (
    <label
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-surface text-xs font-medium text-text-muted transition-colors hover:border-accent/50 hover:text-text focus-within:border-accent",
        compact ? "px-2" : "px-2.5",
        className,
      )}
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
      <span className="sr-only">{t.languageAriaLabel}</span>
      <select
        aria-label={t.languageAriaLabel}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="max-w-[92px] bg-transparent text-xs font-semibold text-text focus:outline-none cursor-pointer sm:max-w-none"
      >
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code} className="bg-surface text-text">
            {compact ? LOCALE_META[code].nativeName : LOCALE_META[code].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
