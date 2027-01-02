"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  CreditCard,
  Heart,
  Library,
  LogIn,
  LogOut,
  Settings,
  User,
  UserPlus,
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
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (loading) {
    return (
      <div
        aria-hidden="true"
        className="h-10 w-10 shrink-0 rounded-full border border-border bg-surface animate-pulse"
      />
    );
  }

  const isSignedIn = Boolean(authenticated && user);
  const initials = isSignedIn
    ? user!.fullName
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "S"
    : "";

  const handleSignOut = async () => {
    setOpen(false);
    await logout();
    router.refresh();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.accountMenuAriaLabel}
        title={isSignedIn ? user!.fullName : t.accountMenuAriaLabel}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text transition-all hover:border-accent/60 hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
      >
        {isSignedIn ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-contrast shadow-sm">
            {initials}
          </span>
        ) : (
          <User className="h-5 w-5 text-text" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-[calc(100%+8px)] z-50 w-[min(calc(100vw-1.5rem),248px)] overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        >
          {isSignedIn && user ? (
            <>
              <div className="border-b border-border bg-surface-elevated/70 px-4 py-3">
                <p className="truncate text-sm font-semibold text-text">{user.fullName}</p>
                <p className="truncate text-xs text-text-muted">
                  {user.email ?? user.phone ?? t.sosonetMember}
                </p>
              </div>

              <div className="p-1.5 space-y-0.5">
                <Link
                  role="menuitem"
                  href="/account"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <User className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{t.myProfile}</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/account/payments"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <CreditCard className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>Payments & Subscriptions</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/library"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <Bookmark className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <span>{t.myWatchlist}</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/library?tab=favorites"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <Heart className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <span>{t.myFavorites}</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/library?tab=history"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <Library className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <span>{t.myLibrary}</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/account/settings"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-elevated"
                >
                  <Settings className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <span>{t.accountSettings}</span>
                </Link>
              </div>

              <div className="border-t border-border p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleSignOut()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-500 transition-colors hover:bg-red-500/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="p-2 space-y-1">
              <Link
                role="menuitem"
                href="/account/login"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-surface-elevated"
              >
                <LogIn className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{t.signIn}</span>
              </Link>
              <Link
                role="menuitem"
                href="/account/register"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.createAccount}</span>
              </Link>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
