"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCardShell, OAuthProviderButtons } from "@/components/auth/AuthCardShell";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const { t } = useI18n();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, confirmPassword }),
      });
      const data = (await res.json().catch(() => null)) as
        | { error?: string; emailVerificationNote?: string }
        | null;

      if (!res.ok) {
        setError(data?.error ?? "Unable to create your account.");
        return;
      }

      setNotice(data?.emailVerificationNote ?? "Account created successfully!");
      await refreshSession();
      window.setTimeout(() => {
        router.push("/account");
        router.refresh();
      }, 900);
    } catch {
      setError("Network error while creating your account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title={t.createAccountTitle}
      subtitle={t.createAccountSubtitle}
      footer={
        <span>
          {t.alreadyHaveAccount}{" "}
          <Link href="/account/login" className="font-semibold text-accent hover:text-accent-hover">
            {t.signIn}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-500"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="reg-name" className="block text-xs font-semibold text-text">
              {t.fullName}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.fullName}
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-email" className="block text-xs font-semibold text-text">
              {t.emailAddress}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-password" className="block text-xs font-semibold text-text">
              {t.password}
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters (letters + numbers)"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-text">
              {t.confirmPassword}
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t.confirmPassword}
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast shadow-sm transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? "..." : t.createAccount}</span>
          </button>
        </form>
      </div>
    </AuthCardShell>
  );
}
