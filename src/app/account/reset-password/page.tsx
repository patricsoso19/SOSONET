"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCardShell } from "@/components/auth/AuthCardShell";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Unable to reset password.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Set a new password"
      subtitle="Choose a strong password for your SosoNet account."
      footer={
        <Link href="/account/login" className="font-semibold text-accent hover:text-accent-hover">
          ← Back to Sign In
        </Link>
      }
    >
      {!token ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center text-sm text-text">
          This password reset link is missing a valid token. Please request a new reset email.
        </div>
      ) : done ? (
        <div className="space-y-4 text-center">
          <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-500">
            <CheckCircle2 className="h-5 w-5" />
            <span>Your password has been updated!</span>
          </div>
          <Link
            href="/account/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover"
          >
            Sign In Now
          </Link>
        </div>
      ) : (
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

          <div className="space-y-1">
            <label htmlFor="reset-password" className="block text-xs font-semibold text-text">
              New password
            </label>
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters (letters + numbers)"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="reset-confirm" className="block text-xs font-semibold text-text">
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? "Updating..." : "Update Password"}</span>
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-text-muted">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
