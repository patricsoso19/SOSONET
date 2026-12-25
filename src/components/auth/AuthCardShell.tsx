"use client";

import Image from "next/image";
import Link from "next/link";
import { Phone } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";

export function AuthCardShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md py-6 sm:py-10">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link href="/" className="mb-4 inline-flex items-center gap-2.5">
            <Image
              src="/images/sosonet-logo-sm.png"
              alt="SosoNet"
              width={44}
              height={44}
              unoptimized
              className="h-11 w-11 shrink-0 object-contain"
            />
            <span className="font-display text-xl font-bold tracking-tight text-text">
              Soso<span className="text-accent">Net</span>
            </span>
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text">{title}</h1>
          <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
        </div>

        {children}

        {footer ? <div className="mt-6 border-t border-border pt-4 text-center text-sm text-text-muted">{footer}</div> : null}
      </div>
    </div>
  );
}

export function OAuthProviderButtons() {
  const { providers } = useAuth();
  const { t } = useI18n();

  return (
    <div className="space-y-2.5">
      {providers.google ? (
        <a
          href="/api/auth/google"
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-bg px-4 text-sm font-semibold text-text transition-colors hover:border-accent/50 hover:bg-surface-elevated"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{t.continueWithGoogle}</span>
        </a>
      ) : (
        <div className="flex h-11 w-full items-center justify-center rounded-xl border border-dashed border-border bg-surface-elevated/40 px-3 text-xs text-text-muted">
          Google Sign-In (requires GOOGLE_CLIENT_ID / SECRET)
        </div>
      )}

      {providers.apple ? (
        <a
          href="/api/auth/apple"
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-bg px-4 text-sm font-semibold text-text transition-colors hover:border-accent/50 hover:bg-surface-elevated"
        >
          <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M16.36 12.7c.02 2.29 2 3.05 2.02 3.06-.02.05-.32 1.09-1.05 2.16-.63.93-1.29 1.85-2.32 1.87-1.01.02-1.34-.6-2.5-.6-1.16 0-1.52.58-2.48.62-1 .04-1.76-.99-2.4-1.91-1.3-1.88-2.3-5.32-.96-7.64.66-1.15 1.85-1.88 3.14-1.9.98-.02 1.91.66 2.5.66.59 0 1.7-.82 2.86-.7.49.02 1.86.2 2.74 1.49-.07.04-1.64.96-1.62 2.89zM14.48 6.45c.53-.64.89-1.53.79-2.42-.76.03-1.69.51-2.24 1.15-.49.57-.92 1.47-.8 2.34.85.07 1.72-.43 2.25-1.07z" />
          </svg>
          <span>{t.continueWithApple}</span>
        </a>
      ) : (
        <div className="flex h-11 w-full items-center justify-center rounded-xl border border-dashed border-border bg-surface-elevated/40 px-3 text-xs text-text-muted">
          Sign in with Apple (requires Apple Developer keys)
        </div>
      )}

      <Link
        href="/account/verify-phone"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-bg px-4 text-sm font-semibold text-text transition-colors hover:border-accent/50 hover:bg-surface-elevated"
      >
        <Phone className="h-4 w-4 text-accent" aria-hidden="true" />
        <span>{t.continueWithPhone}</span>
      </Link>
    </div>
  );
}
