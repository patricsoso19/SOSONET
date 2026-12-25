"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { AuthCardShell, OAuthProviderButtons } from "@/components/auth/AuthCardShell";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";

const ERROR_MESSAGES: Record<string, string> = {
  google_unconfigured: "Google Sign-In is not configured on this server yet.",
  apple_unconfigured: "Sign in with Apple is not configured on this server yet.",
  oauth_state_invalid: "Security verification failed. Please try signing in again.",
  oauth_state_expired: "Your sign-in session expired. Please try again.",
  email_already_registered:
    "An account already exists with this email address. Sign in with your password instead.",
  google_failed: "Google Sign-In could not be completed. Please try again.",
  apple_failed: "Sign in with Apple could not be completed. Please try again.",
};

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();
  const { t } = useI18n();
  const oauthError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthError ? (ERROR_MESSAGES[oauthError] ?? "Unable to sign in. Please try again.") : null,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Invalid email address or password.");
        return;
      }
      await refreshSession();
      router.push("/account");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title={t.welcomeBack}
      subtitle={t.signInSubtitle}
      footer={
        <span>
          {t.newToSosonet}{" "}
          <Link href="/account/register" className="font-semibold text-accent hover:text-accent-hover">
            {t.createAccount}
          </Link>
        </span>
      }
    >
      <div className="space-y-5">
        <OAuthProviderButtons />

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-border" />
          <span className="px-3 text-xs font-medium uppercase tracking-wider text-text-muted">
            {t.orEmail}
          </span>
          <div className="flex-1 border-t border-border" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-semibold text-text">
              {t.emailAddress}
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold text-text">
                {t.password}
              </label>
              <Link
                href="/account/forgot-password"
                className="text-xs font-medium text-accent hover:text-accent-hover"
              >
                {t.forgotPassword}
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.password}
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? "..." : t.signIn}</span>
          </button>
        </form>
      </div>
    </AuthCardShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-text-muted">Loading...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
