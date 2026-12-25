"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  Clock,
  LogOut,
  PlayCircle,
  Settings,
  Sliders,
  User,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";

export function AccountMenu() {
  const router = useRouter();
  const { loading, authenticated, user, logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (loading) {
    return (
      <div
        aria-hidden="true"
        className="h-10 w-10 rounded-xl border border-border bg-surface animate-pulse sm:w-20"
      />
    );
  }

  if (!authenticated || !user) {
    return (
      <div className="flex items-center gap-1.5">
        <Link
          href="/account/login"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-text transition-colors hover:border-accent/50 hover:text-accent sm:px-3.5 sm:text-sm"
        >
          {t.signIn}
        </Link>
        <Link
          href="/account/register"
          className="hidden h-10 items-center justify-center rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover lg:inline-flex"
        >
          {t.createAccount}
        </Link>
      </div>
    );
  }

  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "S";

  const handleSignOut = async () => {
    setOpen(false);
    await logout();
    router.refresh();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface pl-1.5 pr-2 text-sm font-medium text-text transition-colors hover:border-accent/50 cursor-pointer"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-contrast">
          {initials}
        </span>
        <span className="hidden max-w-[110px] truncate xl:inline">{user.fullName}</span>
        <ChevronDown className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        >
          <div className="border-b border-border bg-surface-elevated/60 px-4 py-3">
            <p className="truncate text-sm font-semibold text-text">{user.fullName}</p>
            <p className="truncate text-xs text-text-muted">{user.email ?? user.phone ?? "SosoNet Member"}</p>
          </div>

          <div className="p-1.5">
            <Link
              role="menuitem"
              href="/account"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <User className="h-4 w-4 text-accent" />
              <span>{t.profile}</span>
            </Link>
            <Link
              role="menuitem"
              href="/library"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <Bookmark className="h-4 w-4 text-text-muted" />
              <span>{t.footerWatchlist}</span>
            </Link>
            <Link
              role="menuitem"
              href="/account#continue-watching"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <PlayCircle className="h-4 w-4 text-text-muted" />
              <span>{t.continueWatching}</span>
            </Link>
            <Link
              role="menuitem"
              href="/library?tab=history"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <Clock className="h-4 w-4 text-text-muted" />
              <span>{t.footerViewingHistory}</span>
            </Link>
            <Link
              role="menuitem"
              href="/account/preferences"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <Sliders className="h-4 w-4 text-text-muted" />
              <span>{t.preferences}</span>
            </Link>
            <Link
              role="menuitem"
              href="/account/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text hover:bg-surface-elevated"
            >
              <Settings className="h-4 w-4 text-text-muted" />
              <span>{t.accountSettings}</span>
            </Link>
          </div>

          <div className="border-t border-border p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleSignOut()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
