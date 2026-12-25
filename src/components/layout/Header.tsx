"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Clapperboard, Film, Home, Moon, Search, Sparkles, Sun, Tv } from "lucide-react";
import { useTheme } from "@/components/providers/AppProviders";
import { useLibrary } from "@/features/library/LibraryContext";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./AccountMenu";
import { SearchModal } from "./SearchModal";
import { SmartSearchAutocomplete } from "./SmartSearchAutocomplete";

const NAV_ITEMS = [
  { href: "/", label: "Discover", mobileLabel: "Home", icon: Home },
  { href: "/movies", label: "Movies", mobileLabel: "Movies", icon: Film },
  { href: "/tv", label: "TV Shows", mobileLabel: "TV", icon: Tv },
  { href: "/tv?originCountry=KR", label: "K-Drama", mobileLabel: "K-Drama", icon: Sparkles },
  { href: "/library", label: "Library", mobileLabel: "Library", icon: Bookmark },
];

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { watchlist, hydrated } = useLibrary();
  const [searchOpen, setSearchOpen] = useState(false);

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

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8 2xl:h-[72px] 2xl:max-w-[1920px] 2xl:px-10">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-contrast shadow-sm transition-transform group-hover:scale-105">
                <Clapperboard className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-text">
                Soso<span className="text-accent">Net</span>
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, label }) => {
                const isShortcut = href.includes("?");
                const active = isShortcut
                  ? false
                  : href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-surface-elevated text-text"
                        : "text-text-muted hover:bg-surface-elevated/60 hover:text-text",
                    )}
                  >
                    {label}
                    {href === "/library" && hydrated && watchlist.length > 0 ? (
                      <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        {watchlist.length}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <SmartSearchAutocomplete className="hidden w-56 sm:block md:w-60 lg:w-72 xl:w-80" />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:border-accent/40 hover:text-text sm:hidden cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-elevated hover:text-text cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <AccountMenu />
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-5 px-1.5 py-1.5">
          {NAV_ITEMS.map(({ href, mobileLabel, icon: Icon }) => {
            const isShortcut = href.includes("?");
            const active = isShortcut
              ? false
              : href === "/"
                ? pathname === "/"
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors",
                  active ? "text-accent" : "text-text-muted hover:text-text",
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
