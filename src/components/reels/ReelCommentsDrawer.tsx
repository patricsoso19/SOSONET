"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MessageCircle, Send, Trash2, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";
import type { ReelComment } from "@/lib/reels/types";

export function ReelCommentsDrawer({
  reelId,
  reelTitle,
  open,
  onClose,
  onCountChange,
}: {
  reelId: string | null;
  reelTitle: string;
  open: boolean;
  onClose: () => void;
  onCountChange: (reelId: string, nextCount: number) => void;
}) {
  const { authenticated } = useAuth();
  const { t } = useI18n();
  const [loadedState, setLoadedState] = useState<{
    reelId: string;
    items: ReelComment[];
    error: string | null;
  } | null>(null);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loading = Boolean(open && reelId && loadedState?.reelId !== reelId);
  const comments = loadedState && loadedState.reelId === reelId ? loadedState.items : [];
  const error = submitError ?? (loadedState?.reelId === reelId ? loadedState.error : null);

  useEffect(() => {
    if (!open || !reelId) return;
    let cancelled = false;

    void fetch(`/api/reels/comments?reelId=${encodeURIComponent(reelId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { comments?: ReelComment[] } | null) => {
        if (!cancelled) {
          const list = Array.isArray(data?.comments) ? data.comments : [];
          setLoadedState({ reelId, items: list, error: null });
          onCountChange(reelId, list.length);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedState({
            reelId,
            items: [],
            error: "Could not load comments right now.",
          });
        }
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, reelId, onClose, onCountChange]);

  if (!open || !reelId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/reels/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reelId, body: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as
        | { comment?: ReelComment; error?: string }
        | null;
      if (!res.ok || !data?.comment) {
        setSubmitError(data?.error ?? "Unable to post comment.");
        return;
      }
      const next = [data.comment, ...comments];
      setLoadedState({ reelId, items: next, error: null });
      onCountChange(reelId, next.length);
      setBody("");
    } catch {
      setSubmitError("Network error while posting comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      const res = await fetch(
        `/api/reels/comments?reelId=${encodeURIComponent(reelId)}&commentId=${encodeURIComponent(commentId)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        const next = comments.filter((c) => c.id !== commentId);
        setLoadedState({ reelId, items: next, error: null });
        onCountChange(reelId, next.length);
      }
    } catch {
      setSubmitError("Could not delete comment.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.reelsComments} — ${reelTitle}`}
      onClick={onClose}
    >
      <div
        className="flex h-[min(78vh,560px)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-text">
              <MessageCircle className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>{t.reelsComments}</span>
              <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[11px] text-text-muted">
                {comments.length}
              </span>
            </h2>
            <p className="truncate text-xs text-text-muted">{reelTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="rounded-lg p-1.5 text-text-muted hover:bg-surface-elevated hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              <span>{t.reelsLoading}</span>
            </div>
          ) : comments.length === 0 ? (
            <p className="py-12 text-center text-sm text-text-muted">{t.reelsNoComments}</p>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-bg p-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-text">{comment.authorName}</span>
                    <span className="text-[11px] text-text-muted">
                      {new Date(comment.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="break-words text-sm text-text">{comment.body}</p>
                </div>
                {comment.canDelete ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(comment.id)}
                    aria-label={t.reelsDeleteComment}
                    title={t.reelsDeleteComment}
                    className="rounded-lg p-1.5 text-text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border bg-surface p-3.5">
          {error ? (
            <p role="alert" className="mb-2 text-xs font-medium text-red-500">
              {error}
            </p>
          ) : null}

          {authenticated ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={500}
                placeholder={t.reelsAddComment}
                className="h-10 flex-1 rounded-xl border border-border bg-bg px-3 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || body.trim().length < 2}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{t.reelsPostComment}</span>
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg px-3 py-2.5">
              <p className="text-xs text-text-muted">{t.reelsSignInHint}</p>
              <Link
                href="/account/login"
                className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-contrast hover:bg-accent-hover"
              >
                {t.signIn}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
