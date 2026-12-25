"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import type { PublicUserProfile } from "@/lib/auth/types";

export function SettingsForm({ initial }: { initial: PublicUserProfile }) {
  const router = useRouter();
  const { refreshSession, logout } = useAuth();

  const [fullName, setFullName] = useState(initial.fullName);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload: Record<string, string> = { fullName };
      if (newPassword.trim()) {
        payload.newPassword = newPassword;
        if (initial.hasPassword) payload.currentPassword = currentPassword;
      }
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Unable to update account settings.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Your account settings have been saved.");
      await refreshSession();
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Permanently delete your SosoNet account and all saved history?")) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account/profile", { method: "DELETE" });
      if (res.ok) {
        await logout();
        router.push("/");
        router.refresh();
      } else {
        setError("Unable to delete account right now.");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-5 rounded-2xl border border-border bg-surface p-6 sm:p-8"
      >
        <h2 className="font-display text-lg font-bold text-text">Profile Details</h2>

        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {message ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-500">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="settings-name" className="block text-xs font-semibold text-text">
            Full name
          </label>
          <input
            id="settings-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-semibold text-text-muted">Email</span>
            <p className="mt-1 text-sm text-text">
              {initial.email ?? "Not linked"}{" "}
              {initial.email ? (
                <span className="text-xs text-text-muted">
                  ({initial.emailVerified ? "Verified" : "Unverified"})
                </span>
              ) : null}
            </p>
          </div>
          <div>
            <span className="block text-xs font-semibold text-text-muted">Phone</span>
            <p className="mt-1 text-sm text-text">
              {initial.phone ?? "Not linked"}{" "}
              {initial.phone ? (
                <span className="text-xs text-text-muted">
                  ({initial.phoneVerified ? "Verified" : "Unverified"})
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-5">
          <h3 className="font-display text-base font-bold text-text">
            {initial.hasPassword ? "Change Password" : "Set a Password"}
          </h3>

          {initial.hasPassword ? (
            <div className="space-y-1">
              <label htmlFor="cur-pw" className="block text-xs font-semibold text-text">
                Current password
              </label>
              <input
                id="cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text focus:border-accent focus:outline-none"
              />
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="new-pw" className="block text-xs font-semibold text-text">
              New password <span className="font-normal text-text-muted">(leave blank to keep unchanged)</span>
            </label>
            <input
              id="new-pw"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters (letters + numbers)"
              className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
          <Link
            href="/account"
            className="inline-flex h-11 items-center rounded-xl border border-border bg-bg px-5 text-sm font-semibold text-text hover:border-accent/50"
          >
            Back to Profile
          </Link>
        </div>
      </form>

      <section className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
        <h2 className="font-display text-base font-bold text-red-500">Danger Zone</h2>
        <p className="mt-1 text-xs text-text-muted">
          Permanently remove your SosoNet account, watchlist, viewing history, and preferences.
        </p>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={deleting}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 text-xs font-semibold text-red-500 hover:bg-red-500 hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          <span>{deleting ? "Deleting..." : "Delete Account"}</span>
        </button>
      </section>
    </div>
  );
}
