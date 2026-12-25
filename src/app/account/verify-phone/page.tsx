"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCardShell } from "@/components/auth/AuthCardShell";
import { useAuth } from "@/features/auth/AuthContext";

export default function VerifyPhonePage() {
  const router = useRouter();
  const { providers, refreshSession } = useAuth();

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [fullName, setFullName] = useState("");
  const [countryCode, setCountryCode] = useState("+255");
  const [phone, setPhone] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/auth/phone/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          defaultCountryCode: countryCode,
          fullName: fullName.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { phone?: string; message?: string; error?: string }
        | null;
      if (!res.ok) {
        setError(data?.error ?? "Unable to send verification code.");
        return;
      }
      setNormalizedPhone(data?.phone ?? phone);
      setNotice(data?.message ?? "Verification code sent.");
      setStep("code");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/phone/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone || phone,
          defaultCountryCode: countryCode,
          code,
          fullName: fullName.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Invalid verification code.");
        return;
      }
      await refreshSession();
      router.push("/account");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Phone Sign In & Verification"
      subtitle="Verify your mobile number with a one-time SMS code (Tanzania +255 & international)."
      footer={
        <Link href="/account/login" className="font-semibold text-accent hover:text-accent-hover">
          ← Back to Sign In
        </Link>
      }
    >
      <div className="space-y-4">
        {!providers.phoneOtp ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-text">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              SMS OTP delivery is not configured on this server yet. Add{" "}
              <code className="font-mono">TWILIO_*</code> or{" "}
              <code className="font-mono">AFRICASTALKING_*</code> credentials in{" "}
              <code className="font-mono">.env.local</code> to enable live SMS verification.
            </span>
          </div>
        ) : null}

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

        {step === "phone" ? (
          <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="otp-name" className="block text-xs font-semibold text-text">
                Full name <span className="font-normal text-text-muted">(for new accounts)</span>
              </label>
              <input
                id="otp-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="otp-phone" className="block text-xs font-semibold text-text">
                Mobile phone number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country dialing code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="h-11 rounded-xl border border-border bg-bg px-2.5 text-sm text-text focus:border-accent focus:outline-none"
                >
                  <option value="+255">TZ +255</option>
                  <option value="+254">KE +254</option>
                  <option value="+256">UG +256</option>
                  <option value="+27">ZA +27</option>
                  <option value="+234">NG +234</option>
                  <option value="+1">US +1</option>
                  <option value="+44">UK +44</option>
                </select>
                <input
                  id="otp-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="712 345 678"
                  className="h-11 flex-1 rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !providers.phoneOtp}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{loading ? "Sending code..." : "Send Verification Code"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="otp-code" className="block text-xs font-semibold text-text">
                6-digit verification code sent to {normalizedPhone}
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="h-12 w-full rounded-xl border border-border bg-bg px-4 text-center font-mono text-lg tracking-[0.4em] text-text focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setCode("");
                setNotice(null);
                setError(null);
              }}
              className="w-full text-center text-xs font-medium text-text-muted hover:text-text cursor-pointer"
            >
              Use a different phone number
            </button>
          </form>
        )}
      </div>
    </AuthCardShell>
  );
}
