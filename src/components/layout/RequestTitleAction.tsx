"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";

export function RequestTitleAction({
  title,
  compact = false,
}: {
  title: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleRequest = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle || status === "submitting" || status === "done") return;
    setStatus("submitting");
    setFeedback(null);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: cleanTitle, mediaType: "unknown" }),
      });
      const data = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;
      if (!response.ok) {
        setStatus("error");
        setFeedback(data?.error ?? t.requestErrorDefault);
        return;
      }
      setStatus("done");
      setFeedback(data?.message ?? `"${cleanTitle}"`);
    } catch {
      setStatus("error");
      setFeedback(t.requestErrorDefault);
    }
  };

  if (status === "done") {
    return (
      <div
        role="status"
        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-500"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{feedback}</span>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={() => void handleRequest()}
        disabled={status === "submitting"}
        className={
          compact
            ? "inline-flex h-8 items-center gap-1.5 rounded-full border border-accent/50 bg-accent/15 px-3.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-contrast disabled:opacity-60 cursor-pointer"
            : "inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
        }
      >
        {status === "submitting" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {status === "submitting"
            ? t.requestingBtn
            : `${t.requestTitleBtn}: "${title.trim()}"`}
        </span>
      </button>
      {status === "error" && feedback ? (
        <p className="text-xs text-amber-500">{feedback}</p>
      ) : null}
    </div>
  );
}
