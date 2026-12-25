"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { UserPreferences } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const GENRE_OPTIONS = [
  { id: 28, name: "Action" },
  { id: 12, name: "Adventure" },
  { id: 16, name: "Animation" },
  { id: 35, name: "Comedy" },
  { id: 80, name: "Crime" },
  { id: 99, name: "Documentary" },
  { id: 18, name: "Drama" },
  { id: 10751, name: "Family" },
  { id: 14, name: "Fantasy" },
  { id: 27, name: "Horror" },
  { id: 9648, name: "Mystery" },
  { id: 10749, name: "Romance" },
  { id: 878, name: "Sci-Fi" },
  { id: 53, name: "Thriller" },
];

const LANGUAGE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "ko", label: "Korean" },
  { code: "sw", label: "Swahili" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "hi", label: "Hindi" },
  { code: "ja", label: "Japanese" },
  { code: "ar", label: "Arabic" },
];

const CATEGORY_OPTIONS: { id: "movies" | "series" | "k-drama" | "tv-shows"; label: string }[] = [
  { id: "movies", label: "Movies" },
  { id: "series", label: "Series" },
  { id: "k-drama", label: "K-Drama" },
  { id: "tv-shows", label: "TV Shows" },
];

export function PreferencesForm({ initial }: { initial: UserPreferences }) {
  const [favoriteGenres, setFavoriteGenres] = useState<number[]>(initial.favoriteGenres);
  const [preferredLanguages, setPreferredLanguages] = useState<string[]>(
    initial.preferredLanguages,
  );
  const [preferredCategories, setPreferredCategories] = useState<
    ("movies" | "series" | "k-drama" | "tv-shows")[]
  >(initial.preferredCategories);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = <T,>(list: T[], item: T, setter: (next: T[]) => void) => {
    setSaved(false);
    setter(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/account/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          favoriteGenres,
          preferredLanguages,
          preferredCategories,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Unable to save preferences.");
        return;
      }
      setSaved(true);
    } catch {
      setError("Network error while saving preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-text">Favorite Genres</h2>
        <div className="flex flex-wrap gap-2">
          {GENRE_OPTIONS.map((g) => {
            const active = favoriteGenres.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => toggle(favoriteGenres, g.id, setFavoriteGenres)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-accent bg-accent text-accent-contrast"
                    : "border-border bg-bg text-text-muted hover:text-text",
                )}
              >
                {g.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-text">Preferred Languages</h2>
        <div className="flex flex-wrap gap-2">
          {LANGUAGE_OPTIONS.map((l) => {
            const active = preferredLanguages.includes(l.code);
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => toggle(preferredLanguages, l.code, setPreferredLanguages)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-accent bg-accent text-accent-contrast"
                    : "border-border bg-bg text-text-muted hover:text-text",
                )}
              >
                {l.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-text">Preferred Categories</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_OPTIONS.map((c) => {
            const active = preferredCategories.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(preferredCategories, c.id, setPreferredCategories)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-accent bg-accent text-accent-contrast"
                    : "border-border bg-bg text-text-muted hover:text-text",
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {saved ? (
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-500">
          <CheckCircle2 className="h-4 w-4" />
          Preferences saved! Your homepage recommendations will update automatically.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>{saving ? "Saving..." : "Save Preferences"}</span>
        </button>
        <Link
          href="/account"
          className="inline-flex h-11 items-center rounded-xl border border-border bg-bg px-5 text-sm font-semibold text-text hover:border-accent/50"
        >
          Back to Profile
        </Link>
      </div>
    </div>
  );
}
