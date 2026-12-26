"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Flag, Loader2, MessageCircle, Pencil, Send, Trash2, X } from "lucide-react";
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [reportedIds, setReportedIds] = useState<Set<string>>(() => new Set());
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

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
        setStatusNotice("Comment deleted.");
        window.setTimeout(() => setStatusNotice(null), 2500);
      }
    } catch {
      setSubmitError("Could not delete comment.");
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editingBody.trim();
    if (trimmed.length < 2 || savingEdit) return;
    setSavingEdit(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/reels/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit", reelId, commentId, body: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as
        | { comment?: ReelComment; error?: string }
        | null;
      if (!res.ok || !data?.comment) {
        setSubmitError(data?.error ?? "Unable to update comment.");
        return;
      }
      const next = comments.map((c) => (c.id === commentId ? data.comment! : c));
      setLoadedState({ reelId, items: next, error: null });
      setEditingId(null);
      setEditingBody("");
      setStatusNotice("Comment updated.");
      window.setTimeout(() => setStatusNotice(null), 2500);
    } catch {
      setSubmitError("Network error while updating comment.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReport = async (commentId: string) => {
    if (!authenticated) {
      setSubmitError("Sign in to report inappropriate comments.");
      return;
    }
    try {
      const res = await fetch("/api/reels/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report",
          reelId,
          commentId,
          reason: "Inappropriate content",
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { reported?: boolean; alreadyReported?: boolean; error?: string }
        | null;
      if (!res.ok) {
        setSubmitError(data?.error ?? "Could not report comment.");
        return;
      }
      setReportedIds((prev) => {
        const next = new Set(prev);
        next.add(commentId);
        return next;
      });
      setStatusNotice(
        data?.alreadyReported
          ? "You already reported this comment."
          : "Comment reported for moderation.",
      );
      window.setTimeout(() => setStatusNotice(null), 3000);
    } catch {
      setSubmitError("Could not report comment.");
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
            comments.map((comment) => {
              const isEditing = editingId === comment.id;
              const isReported = reportedIds.has(comment.id);
              return (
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
                      {comment.editedAt ? (
                        <span className="text-[10px] italic text-text-muted">(edited)</span>
                      ) : null}
                    </div>
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={editingBody}
                          onChange={(e) => setEditingBody(e.target.value)}
                          maxLength={500}
                          aria-label="Edit comment"
                          className="h-8 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-text focus:border-accent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingEdit || editingBody.trim().length < 2}
                          onClick={() => void handleSaveEdit(comment.id)}
                          aria-label="Save edited comment"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast disabled:opacity-50 cursor-pointer"
                        >
                          {savingEdit ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditingBody("");
                          }}
                          aria-label="Cancel edit"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted hover:text-text cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="break-words text-sm text-text">{comment.body}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {comment.canEdit && !isEditing ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditingBody(comment.body);
                        }}
                        aria-label="Edit comment"
                        title="Edit comment"
                        className="rounded-lg p-1.5 text-text-muted hover:bg-surface-elevated hover:text-text cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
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
                    {!comment.canDelete ? (
                      <button
                        type="button"
                        onClick={() => void handleReport(comment.id)}
                        aria-label={isReported ? "Reported" : "Report comment"}
                        title={isReported ? "Reported" : "Report comment"}
                        disabled={isReported}
                        className="rounded-lg p-1.5 text-text-muted hover:bg-amber-500/10 hover:text-amber-500 disabled:text-amber-500 cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-border bg-surface p-3.5">
          {statusNotice ? (
            <p role="status" className="mb-2 text-xs font-medium text-emerald-500">
              {statusNotice}
            </p>
          ) : null}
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
