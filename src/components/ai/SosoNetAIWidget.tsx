"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  Film,
  Loader2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Tv,
  X,
} from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { buildImageUrl, formatRating, isTmdbImageUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AiRecommendation {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  year: string;
  rating: number;
  posterPath: string | null;
  badgeLabel: string;
  href: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  recommendations?: AiRecommendation[];
  mode?: "ai" | "fallback";
}

export function SosoNetAIWidget() {
  const pathname = usePathname();
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(1);

  const starterPrompts = [
    t.aiPromptRecommend,
    t.aiPromptAction,
    t.aiPromptHorror,
    t.aiPromptReels,
  ];

  const welcomeMessage: ChatMessage = {
    id: "welcome",
    role: "assistant",
    content: t.aiWelcome,
  };
  const visibleMessages = messages.length > 0 ? [welcomeMessage, ...messages] : [welcomeMessage];

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userId = `u-${nextIdRef.current++}`;
    const userMsg: ChatMessage = {
      id: userId,
      role: "user",
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const apiMessages = nextHistory
        .slice(-12)
        .map(({ role, content }) => ({ role, content }));

      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          pageContext: {
            pathname,
            locale,
            pageTitle: typeof document !== "undefined" ? document.title : undefined,
          },
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            reply?: string;
            error?: string;
            recommendations?: AiRecommendation[];
            mode?: "ai" | "fallback";
          }
        | null;

      if (!response.ok || !data?.reply) {
        setError(data?.error ?? t.aiUnavailableError);
        return;
      }

      const assistantId = `a-${nextIdRef.current++}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: data.reply!,
          recommendations: Array.isArray(data.recommendations)
            ? data.recommendations
            : undefined,
          mode: data.mode,
        },
      ]);
    } catch {
      setError(t.aiUnavailableError);
    } finally {
      setLoading(false);
    }
  };

  if (pathname.startsWith("/reels")) {
    return null;
  }

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] end-3 z-50 md:bottom-6 md:end-6">
      {open ? (
        <section
          role="dialog"
          aria-label="SosoNet AI"
          className="flex h-[min(calc(100dvh-9.5rem-env(safe-area-inset-bottom,0px)),560px)] w-[min(calc(100vw-1.5rem),400px)] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        >
          {/* Header */}
          <header className="flex items-center justify-between gap-2 border-b border-border bg-surface-elevated px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast shadow-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-bold text-text">SosoNet AI</h2>
                <p className="truncate text-[11px] text-text-muted">{t.aiSubtitle}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                aria-label={t.aiClearChat}
                title={t.aiClearChat}
                className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface hover:text-text cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.aiMinimize}
                title={t.aiMinimize}
                className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface hover:text-text cursor-pointer"
              >
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.aiClose}
                title={t.aiClose}
                className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface hover:text-text cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm sm:p-4">
            {visibleMessages.map((msg) => (
              <div key={msg.id} className="space-y-2">
                <div
                  className={cn(
                    "flex",
                    msg.role === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed break-words",
                      msg.role === "user"
                        ? "rounded-ee-sm bg-accent font-medium text-accent-contrast"
                        : "rounded-es-sm border border-border bg-surface-elevated text-text",
                    )}
                  >
                    {msg.content}
                    {msg.role === "assistant" && msg.mode === "fallback" ? (
                      <div className="mt-2 border-t border-border/60 pt-1.5 text-[10px] font-medium text-text-muted">
                        {t.aiFallbackBadge}
                      </div>
                    ) : null}
                  </div>
                </div>

                {msg.recommendations && msg.recommendations.length > 0 ? (
                  <div className="grid grid-cols-1 gap-1.5 ps-1">
                    {msg.recommendations.slice(0, 4).map((rec) => {
                      const posterUrl = buildImageUrl(rec.posterPath, "w185");
                      return (
                        <Link
                          key={rec.href}
                          href={rec.href}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl border border-border bg-bg p-2 transition-colors hover:border-accent/60 hover:bg-surface-elevated"
                        >
                          <div className="relative h-12 w-8 shrink-0 overflow-hidden rounded-md bg-surface-elevated">
                            {posterUrl ? (
                              <Image
                                src={posterUrl}
                                alt={rec.title}
                                fill
                                unoptimized={!isTmdbImageUrl(posterUrl)}
                                sizes="32px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-text-muted">
                                {rec.mediaType === "tv" ? (
                                  <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-text">{rec.title}</p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                              <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-accent">
                                {rec.badgeLabel}
                              </span>
                              <span>{rec.year}</span>
                              {rec.rating > 0 ? (
                                <span className="inline-flex items-center gap-0.5 font-medium text-text">
                                  <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                  {formatRating(rec.rating)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ))}

            {messages.length === 0 && !loading ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-full border border-border bg-bg px-3 py-1.5 text-start text-xs font-medium text-text-muted transition-colors hover:border-accent/60 hover:text-accent cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
                <span>SosoNet AI...</span>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-border bg-surface p-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder={t.aiPlaceholder}
              className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label={t.aiSend}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-contrast transition-colors hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.aiOpenAria}
          title="SosoNet AI"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-accent font-display text-xs font-extrabold tracking-wide text-accent-contrast shadow-xl transition-transform hover:scale-105 hover:bg-accent-hover focus-visible:ring-3 focus-visible:ring-accent cursor-pointer sm:h-12 sm:w-12 sm:text-sm"
        >
          AI
        </button>
      )}
    </div>
  );
}
