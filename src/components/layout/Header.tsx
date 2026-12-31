"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Clapperboard, Film, Home, Languages, Moon, Sun, Tv } from "lucide-react";
import { useTheme } from "@/components/providers/AppProviders";
import { useI18n } from "@/features/i18n/I18nContext";
import { useLibrary } from "@/features/library/LibraryContext";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SearchModal } from "./SearchModal";
import { SmartSearchAutocomplete } from "./SmartSearchAutocomplete";

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const { watchlist, hydrated } = useLibrary();
  const [searchOpen, setSearchOpen] = useState(false);

  const navItems = [
    { href: "/", label: t.navDiscover, icon: Home },
    { href: "/movies", label: t.navMovies, icon: Film },
    { href: "/translated-movies", label: "Movies za Kutafsiriwa", mobileLabel: "Tafsiri", icon: Languages },
    { href: "/tv", label: t.navTv, icon: Tv },
    { href: "/reels", label: t.navReels, icon: Clapperboard },
    { href: "/library", label: t.navLibrary, icon: Bookmark },
  ];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const themeAriaLabel = theme === "dark" ? t.switchToLightTheme : t.switchToDarkTheme;

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b border-border backdrop-blur-xl transition-colors"
        style={{ backgroundColor: "var(--header-bg)" }}
      >
        {/* Mobile & Small Tablet Two-Row Header (< lg) */}
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 px-3 py-2.5 sm:px-6 lg:hidden">
          {/* Row 1: Logo + Brand | Language Selector + Profile Button */}
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="group flex shrink-0 items-center gap-2 min-w-0">
              <Image
                src="/images/sosonet-logo-sm.png"
                alt="SosoNet"
                width={34}
                height={34}
                unoptimized
                priority
                className="h-8 w-8 shrink-0 object-contain transition-transform group-hover:scale-105 sm:h-9 sm:w-9"
              />
              <span className="font-display text-base font-bold tracking-tight text-text sm:text-lg">
                Soso<span className="text-accent">Net</span>
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <LanguageSwitcher compact />
              <AccountMenu />
            </div>
          </div>

          {/* Row 2: Full-width visible Search Input + Search Button + Theme Toggle */}
          <div className="flex w-full items-center gap-2">
            <SmartSearchAutocomplete
              compact
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeAriaLabel}
              title={themeAriaLabel}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:border-accent/50 hover:bg-surface-elevated hover:text-text cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-text" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Tablet Primary Navigation Row (md to < lg) */}
          <nav
            aria-label={t.primaryNavAria}
            className="hidden items-center gap-1 border-t border-border/60 pt-2 md:flex"
          >
            {navItems.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                    active
                      ? "bg-surface-elevated text-text font-semibold"
                      : "text-text-muted hover:bg-surface-elevated/60 hover:text-text",
                    href === "/reels" && active && "text-accent",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active || href === "/reels" ? "text-accent" : "text-text-muted",
                    )}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  {href === "/library" && hydrated && watchlist.length > 0 ? (
                    <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                      {watchlist.length}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Desktop, Ultra-wide & Smart TV Single-Row Header (lg+) */}
        <div className="mx-auto hidden h-16 max-w-[1600px] items-center justify-between gap-4 px-6 lg:flex lg:px-8 2xl:h-[74px] 2xl:max-w-[2048px] 2xl:px-10">
          <div className="flex min-w-0 items-center gap-5 xl:gap-8">
            <Link href="/" className="group flex shrink-0 items-center gap-2.5">
              <Image
                src="/images/sosonet-logo-sm.png"
                alt="SosoNet"
                width={38}
                height={38}
                unoptimized
                priority
                className="h-9 w-9 shrink-0 object-contain transition-transform group-hover:scale-105 2xl:h-10 2xl:w-10"
              />
              <span className="font-display text-lg font-bold tracking-tight text-text 2xl:text-xl">
                Soso<span className="text-accent">Net</span>
              </span>
            </Link>

            <nav aria-label={t.primaryNavAria} className="flex items-center gap-1">
              {navItems.map(({ href, label }) => {
                const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors xl:px-3.5",
                      active
                        ? "bg-surface-elevated text-text font-semibold"
                        : "text-text-muted hover:bg-surface-elevated/60 hover:text-text",
                      href === "/reels" && active && "text-accent",
                    )}
                  >
                    {href === "/reels" ? (
                      <Clapperboard className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                    {href === "/library" && hydrated && watchlist.length > 0 ? (
                      <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                        {watchlist.length}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 xl:gap-2.5">
            <SmartSearchAutocomplete className="w-56 xl:w-72 2xl:w-88" />
            <LanguageSwitcher />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeAriaLabel}
              title={themeAriaLabel}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:border-accent/50 hover:bg-surface-elevated hover:text-text cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-text" aria-hidden="true" />
              )}
            </button>
            <AccountMenu />
          </div>
        </div>
      </header>

      {/* Permanent Mobile Bottom Navigation (always visible on < md) */}
      <nav
        aria-label={t.mobileNavAria}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border backdrop-blur-xl md:hidden"
        style={{
          backgroundColor: "var(--nav-bg)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        <div className="grid h-16 grid-cols-6 items-stretch px-1">
          {navItems.map(({ href, label, mobileLabel, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 transition-colors",
                  active ? "text-accent" : "text-text-muted hover:text-text",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
                ) : null}
                <span className="relative flex items-center justify-center">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {href === "/library" && hydrated && watchlist.length > 0 ? (
                    <span className="absolute -end-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold leading-none text-accent-contrast">
                      {watchlist.length > 9 ? "9+" : watchlist.length}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate text-[10px] font-semibold leading-tight tracking-tight">
                  {mobileLabel ?? label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
