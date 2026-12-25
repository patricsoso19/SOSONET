"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCardShell } from "@/components/auth/AuthCardShell";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [state, setState] = useState<"loading" | "ok" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState<string>(
    token ? "Verifying your email address..." : "Missing verification token.",
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { message?: string; error?: string }
          | null;
        if (cancelled) return;
        if (res.ok) {
          setState("ok");
          setMessage(data?.message ?? "Your email address has been verified.");
        } else {
          setState("error");
          setMessage(data?.error ?? "This verification link is invalid or expired.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState("error");
          setMessage("Network error while verifying email.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <AuthCardShell title="Verify your email" subtitle="SosoNet account confirmation">
      <div className="space-y-4 text-center">
        {state === "loading" ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-text-muted">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
            <span>{message}</span>
          </div>
        ) : state === "ok" ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-emerald-500">
            <CheckCircle2 className="h-8 w-8" />
            <p className="text-sm font-semibold">{message}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-text">
            <AlertCircle className="h-8 w-8 text-amber-400" />
            <p className="text-sm font-medium">{message}</p>
          </div>
        )}

        <Link
          href="/account"
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover"
        >
          Go to My Account
        </Link>
      </div>
    </AuthCardShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-text-muted">Loading...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
