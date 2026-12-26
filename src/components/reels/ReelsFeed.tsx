"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Share2,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useI18n } from "@/features/i18n/I18nContext";
import {
  filterReelsByGenre,
  isAllowedDirectVideoUrl,
  isAllowedSocialEmbedUrl,
  isSafeInternalMediaHref,
  REEL_GENRES,
  type ReelGenreSlug,
  type ReelItem,
  type ReelStorageDiagnostics,
} from "@/lib/reels/types";
import { cn } from "@/lib/utils";
import { ReelCommentsDrawer } from "./ReelCommentsDrawer";

const GUEST_LIKES_KEY = "sosonet.reels.likes";
const GUEST_SAVES_KEY = "sosonet.reels.saves";

const YOUTUBE_UNAVAILABLE_ERRORS = new Set([2, 5, 100, 101, 150]);

const guestListeners = new Set<() => void>();
const guestCache: Record<string, string> = {};

function subscribeGuestStorage(callback: () => void) {
  guestListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === GUEST_LIKES_KEY || e.key === GUEST_SAVES_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    guestListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readGuestSnapshot(key: string): string {
  if (typeof window === "undefined") return "[]";
  try {
    const raw = window.localStorage.getItem(key) ?? "[]";
    guestCache[key] = raw;
    return raw;
  } catch {
    return guestCache[key] ?? "[]";
  }
}

function parseGuestSet(raw: string): Set<string> {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeGuestSet(key: string, set: Set<string>) {
  const raw = JSON.stringify([...set]);
  guestCache[key] = raw;
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    // Ignore storage errors
  }
  for (const listener of guestListeners) listener();
}

function buildYouTubeEmbedSrc(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.toLowerCase() !== "www.youtube-nocookie.com") {
      return rawUrl;
    }
    parsed.searchParams.set("enablejsapi", "1");
    parsed.searchParams.set("playsinline", "1");
    parsed.searchParams.set("rel", "0");
    parsed.searchParams.set("modestbranding", "1");
    parsed.searchParams.set("iv_load_policy", "3");
    parsed.searchParams.set("mute", "1");
    parsed.searchParams.set("controls", "1");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function sendYouTubeCommand(iframe: HTMLIFrameElement | undefined, func: string, args: unknown[] = []) {
  if (!iframe?.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube-nocookie.com",
    );
  } catch {
    // Ignore cross-origin postMessage race
  }
}

function isPlayableReel(reel: ReelItem): boolean {
  if (reel.sourceType === "direct_video") {
    return isAllowedDirectVideoUrl(reel.videoUrl);
  }
  return isAllowedSocialEmbedUrl(reel.embedUrl);
}

export function ReelsFeed({
  initialGenre,
  initialReels,
  initialStorageStatus,
}: {
  initialGenre: ReelGenreSlug;
  initialReels: ReelItem[];
  initialStorageStatus: ReelStorageDiagnostics;
}) {
  const router = useRouter();
  const { authenticated } = useAuth();
  const { t } = useI18n();

  const [selectedGenre, setSelectedGenre] = useState<ReelGenreSlug>(initialGenre);
  const [rawReels, setReels] = useState<ReelItem[]>(() =>
    filterReelsByGenre(initialReels, initialGenre).filter(isPlayableReel),
  );
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<ReelStorageDiagnostics>(initialStorageStatus);
  const [hasMore, setHasMore] = useState(initialReels.length === 100);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pausedReelIds, setPausedReelIds] = useState<Set<string>>(() => new Set());
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<{ id: string; title: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const feedRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<number, HTMLElement>>(new Map());
  const videoRefs = useRef<Map<number, HTMLVideoElement>>(new Map());
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const reportedViewsRef = useRef<Set<string>>(new Set());
  const reportedErrorsRef = useRef<Set<string>>(new Set());
  const lastTapRef = useRef<{ reelId: string; ts: number }>({ reelId: "", ts: 0 });
  const abortRef = useRef<AbortController | null>(null);
  const loadingMoreRef = useRef(false);

  const trackReelEvent = useCallback(
    (reelId: string, event: "view" | "watch_now_click" | "download_click" | "playback_error") => {
      try {
        void fetch("/api/reels/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reelId, event }),
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Non-blocking analytics
      }
    },
    [],
  );

  const markReelBroken = useCallback(
    (reelId: string) => {
      if (!reportedErrorsRef.current.has(reelId)) {
        reportedErrorsRef.current.add(reelId);
        trackReelEvent(reelId, "playback_error");
      }
      setBrokenIds((prev) => {
        if (prev.has(reelId)) return prev;
        const next = new Set(prev);
        next.add(reelId);
        return next;
      });
    },
    [trackReelEvent],
  );

  const guestLikesRaw = useSyncExternalStore(
    subscribeGuestStorage,
    () => readGuestSnapshot(GUEST_LIKES_KEY),
    () => "[]",
  );
  const guestSavesRaw = useSyncExternalStore(
    subscribeGuestStorage,
    () => readGuestSnapshot(GUEST_SAVES_KEY),
    () => "[]",
  );

  const reels = useMemo(() => {
    const visible = rawReels.filter((r) => !brokenIds.has(r.id) && isPlayableReel(r));
    if (authenticated) return visible;
    const guestLikes = parseGuestSet(guestLikesRaw);
    const guestSaves = parseGuestSet(guestSavesRaw);
    if (guestLikes.size === 0 && guestSaves.size === 0) return visible;
    return visible.map((reel) => {
      const isGuestLiked = guestLikes.has(reel.id);
      const isGuestSaved = guestSaves.has(reel.id);
      return {
        ...reel,
        likedByUser: isGuestLiked || reel.likedByUser,
        likeCount: isGuestLiked ? Math.max(1, reel.likeCount) : reel.likeCount,
        savedByUser: isGuestSaved || reel.savedByUser,
      };
    });
  }, [authenticated, brokenIds, rawReels, guestLikesRaw, guestSavesRaw]);

  const safeActiveIndex = reels.length === 0 ? 0 : Math.min(activeIndex, reels.length - 1);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Track which vertical full-screen movie clip is currently visible
  useEffect(() => {
    const container = feedRef.current;
    if (!container || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idxAttr = entry.target.getAttribute("data-reel-index");
            if (idxAttr !== null) {
              const parsed = Number.parseInt(idxAttr, 10);
              if (Number.isFinite(parsed)) {
                setActiveIndex(parsed);
              }
            }
          }
        }
      },
      { root: container, threshold: [0.55, 0.75] },
    );

    for (const el of itemRefs.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [reels]);

  // Listen to YouTube IFrame postMessage events to detect unavailable/non-embeddable videos
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== "https://www.youtube-nocookie.com") return;
      let payload: { event?: string; info?: number; id?: string } | null = null;
      if (typeof event.data === "string") {
        try {
          payload = JSON.parse(event.data) as { event?: string; info?: number; id?: string };
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === "object") {
        payload = event.data as { event?: string; info?: number; id?: string };
      }
      if (!payload) return;

      if (payload.event === "onError" && typeof payload.info === "number") {
        if (YOUTUBE_UNAVAILABLE_ERRORS.has(payload.info)) {
          // Match which reel iframe sent this error
          for (const [reelId, iframe] of iframeRefs.current.entries()) {
            if (iframe.contentWindow === event.source || payload.id === reelId) {
              markReelBroken(reelId);
              break;
            }
          }
        }
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [markReelBroken]);

  // Auto-play active video (HTML5 <video> & YouTube iframe), pause all inactive videos
  useEffect(() => {
    const activeReel = reels[safeActiveIndex];
    const activePaused = activeReel ? pausedReelIds.has(activeReel.id) : false;
    if (activeReel && !reportedViewsRef.current.has(activeReel.id)) {
      reportedViewsRef.current.add(activeReel.id);
      trackReelEvent(activeReel.id, "view");
    }

    for (const [idx, video] of videoRefs.current.entries()) {
      if (idx === safeActiveIndex) {
        video.muted = muted;
        if (activePaused) video.pause();
        else void video.play().catch(() => {});
      } else {
        video.pause();
      }
    }

    reels.forEach((reel, idx) => {
      if (reel.sourceType !== "youtube_shorts") return;
      const iframe = iframeRefs.current.get(reel.id);
      if (!iframe) return;
      if (idx === safeActiveIndex && !pausedReelIds.has(reel.id)) {
        sendYouTubeCommand(iframe, muted ? "mute" : "unMute");
        sendYouTubeCommand(iframe, "playVideo");
      } else {
        sendYouTubeCommand(iframe, "pauseVideo");
      }
    });
  }, [safeActiveIndex, muted, reels, trackReelEvent, pausedReelIds]);

  // Desktop ArrowUp / ArrowDown navigation between movie clips
  const handleFeedKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const nextIdx =
        e.key === "ArrowDown"
          ? Math.min(reels.length - 1, safeActiveIndex + 1)
          : Math.max(0, safeActiveIndex - 1);
      const target = itemRefs.current.get(nextIdx);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [safeActiveIndex, reels.length],
  );

  // Switch genre cleanly and keep feed purely moving video clips
  const handleSelectGenre = useCallback(
    async (nextGenre: ReelGenreSlug) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setSelectedGenre(nextGenre);
      setCommentsTarget(null);
      setActiveIndex(0);
      setReels([]);
      setHasMore(false);
      setPausedReelIds(new Set());
      setError(null);
      setLoading(true);
      itemRefs.current.clear();
      videoRefs.current.clear();
      iframeRefs.current.clear();

      if (feedRef.current) {
        feedRef.current.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }

      const url = nextGenre === "all" ? "/reels" : `/reels?genre=${encodeURIComponent(nextGenre)}`;
      router.push(url, { scroll: false });

      try {
        const res = await fetch(`/api/reels?genre=${encodeURIComponent(nextGenre)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as
          | { reels?: ReelItem[]; error?: string; storageStatus?: ReelStorageDiagnostics; hasMore?: boolean }
          | null;

        if (controller.signal.aborted) return;

        if (!res.ok) {
          setError(data?.error ?? "Unable to load movie scenes right now.");
          setReels([]);
          return;
        }

        if (data?.storageStatus) setStorageStatus(data.storageStatus);
        setHasMore(Boolean(data?.hasMore));

        const filtered = filterReelsByGenre(
          Array.isArray(data?.reels) ? data.reels : [],
          nextGenre,
        ).filter(isPlayableReel);
        setReels(filtered);
        setActiveIndex(0);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Network error while switching genres.");
          setReels([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [router],
  );

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMoreRef.current || loading || error) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const exclude = rawReels.map((reel) => reel.id).join(",");
      const res = await fetch(
        `/api/reels?genre=${encodeURIComponent(selectedGenre)}&exclude=${encodeURIComponent(exclude)}`,
        { cache: "no-store" },
      );
      const data = (await res.json().catch(() => null)) as
        | { reels?: ReelItem[]; hasMore?: boolean }
        | null;
      if (!res.ok) throw new Error("Unable to load more Reels.");
      const next = Array.isArray(data?.reels) ? data.reels.filter(isPlayableReel) : [];
      const existing = new Set(rawReels.map((reel) => reel.id));
      const fresh = next.filter((reel) => !existing.has(reel.id));
      setReels((current) => [...current, ...fresh]);
      setHasMore(Boolean(data?.hasMore) && fresh.length > 0);
    } catch {
      showToast("Could not load more Reels. Please try again.");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [error, hasMore, loading, rawReels, selectedGenre, showToast]);

  useEffect(() => {
    const container = feedRef.current;
    if (!container) return;
    const onScroll = () => {
      if (container.scrollTop + container.clientHeight >= container.scrollHeight - container.clientHeight) {
        void loadMore();
      }
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, [loadMore]);

  const handleToggleLike = useCallback(
    async (reel: ReelItem, forceLike = false) => {
      if (forceLike && reel.likedByUser) return;

      const nextLiked = forceLike ? true : !reel.likedByUser;
      const delta = nextLiked === reel.likedByUser ? 0 : nextLiked ? 1 : -1;

      setReels((prev) =>
        prev.map((item) =>
          item.id === reel.id
            ? {
                ...item,
                likedByUser: nextLiked,
                likeCount: Math.max(0, item.likeCount + delta),
              }
            : item,
        ),
      );

      if (!authenticated) {
        const guestLikes = parseGuestSet(readGuestSnapshot(GUEST_LIKES_KEY));
        if (nextLiked) guestLikes.add(reel.id);
        else guestLikes.delete(reel.id);
        writeGuestSet(GUEST_LIKES_KEY, guestLikes);
        return;
      }

      try {
        const res = await fetch("/api/reels/like", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reelId: reel.id, forceLike }),
        });
        if (res.ok) {
          const data = (await res.json()) as { liked: boolean; likeCount: number };
          setReels((prev) =>
            prev.map((item) =>
              item.id === reel.id
                ? { ...item, likedByUser: data.liked, likeCount: data.likeCount }
                : item,
            ),
          );
        }
      } catch {
        // Keep optimistic UI
      }
    },
    [authenticated],
  );

  const handleToggleSave = useCallback(
    async (reel: ReelItem) => {
      const nextSaved = !reel.savedByUser;
      setReels((prev) =>
        prev.map((item) => (item.id === reel.id ? { ...item, savedByUser: nextSaved } : item)),
      );

      if (!authenticated) {
        const guestSaves = parseGuestSet(readGuestSnapshot(GUEST_SAVES_KEY));
        if (nextSaved) guestSaves.add(reel.id);
        else guestSaves.delete(reel.id);
        writeGuestSet(GUEST_SAVES_KEY, guestSaves);
        showToast(nextSaved ? t.reelsSaved : "Removed from saved");
        return;
      }

      try {
        const res = await fetch("/api/reels/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: reel.id,
            movieId: reel.linkedMedia?.movieId ?? 0,
            mediaType: reel.linkedMedia?.mediaType ?? "movie",
            title: reel.title,
            year: reel.linkedMedia?.year ?? reel.publishedAt.slice(0, 4),
            rating: reel.linkedMedia?.rating ?? 0,
            posterPath: null,
            backdropPath: null,
            href: reel.linkedMedia?.href ?? `/reels?genre=${selectedGenre}`,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { saved: boolean };
          setReels((prev) =>
            prev.map((item) =>
              item.id === reel.id ? { ...item, savedByUser: data.saved } : item,
            ),
          );
          showToast(data.saved ? t.reelsSaved : "Removed from saved");
        }
      } catch {
        showToast("Could not sync saved reel.");
      }
    },
    [authenticated, selectedGenre, showToast, t.reelsSaved],
  );

  const handleVideoSurfaceTap = useCallback(
    (reel: ReelItem) => {
      const now = Date.now();
      const prev = lastTapRef.current;
      if (prev.reelId === reel.id && now - prev.ts < 320) {
        setHeartBurstId(reel.id);
        window.setTimeout(() => setHeartBurstId((cur) => (cur === reel.id ? null : cur)), 760);
        void handleToggleLike(reel, true);
        lastTapRef.current = { reelId: "", ts: 0 };
      } else {
        lastTapRef.current = { reelId: reel.id, ts: now };
      }
    },
    [handleToggleLike],
  );

  const handleShare = useCallback(
    async (reel: ReelItem) => {
      const shareUrl = `${window.location.origin}${reel.linkedMedia?.href ?? `/reels?genre=${selectedGenre}`}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: reel.title, url: shareUrl });
          return;
        } catch {
          // User cancelled
        }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast("Link copied");
      } catch {
        showToast(shareUrl);
      }
    },
    [selectedGenre, showToast],
  );

  const handleCommentCountChange = useCallback((reelId: string, nextCount: number) => {
    setReels((prev) =>
      prev.map((item) => (item.id === reelId ? { ...item, commentCount: nextCount } : item)),
    );
  }, []);

  return (
    <div className="relative -mx-4 -my-5 h-[calc(100dvh-4rem-4.25rem)] w-[calc(100%+2rem)] overflow-hidden bg-black sm:-mx-6 sm:-my-6 sm:w-[calc(100%+3rem)] md:h-[calc(100dvh-4rem)] lg:-mx-8 lg:w-[calc(100%+4rem)] 2xl:h-[calc(100dvh-4.5rem)] 2xl:-mx-10 2xl:w-[calc(100%+5rem)]">
      {/* Compact translucent genre pill overlay — zero wasted space */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center px-3">
        <div
          role="tablist"
          aria-label="Reels genres"
          className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full bg-black/45 p-1 backdrop-blur-md"
        >
          {REEL_GENRES.map((genre) => {
            const active = selectedGenre === genre.slug;
            const displayLabel = genre.slug === "all" ? t.reelsAll : genre.label;
            return (
              <button
                key={genre.slug}
                type="button"
                role="tab"
                aria-selected={active}
                data-genre-tab={genre.slug}
                onClick={() => void handleSelectGenre(genre.slug)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer sm:text-[11px]",
                  active
                    ? "bg-accent text-accent-contrast"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                {displayLabel}
              </button>
            );
          })}
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-black/85 px-4 py-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      ) : null}

      {/* Pure Video States */}
      {loading ? (
        <div className="flex h-full w-full items-center justify-center bg-black text-white/70">
          <Loader2 className="h-8 w-8 animate-spin text-accent" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-black px-6 text-center text-white">
          <Video className="h-9 w-9 text-white/50" aria-hidden="true" />
          <p className="text-sm text-white/80">{error}</p>
          <button
            type="button"
            onClick={() => void handleSelectGenre(selectedGenre)}
            className="rounded-full bg-accent px-5 py-2 text-xs font-bold uppercase tracking-wide text-accent-contrast cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : reels.length === 0 ? (
        <div
          data-testid="reels-empty-state"
          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-black px-6 text-center text-white"
        >
          <Video className="h-10 w-10 text-accent/80" aria-hidden="true" />
          <p className="font-display text-lg font-bold">{t.reelsEmptyTitle}</p>
          <p className="max-w-md text-xs leading-6 text-white/65">{storageStatus.message}</p>
          <a
            href="/api/reels/health"
            target="_blank"
            rel="noreferrer"
            className="mt-1 rounded-full border border-white/25 px-4 py-2 text-[11px] font-semibold text-white/85 transition hover:bg-white/10"
          >
            Run Reels Health Check
          </a>
          {storageStatus.state === "missing" || storageStatus.state === "invalid" || storageStatus.state === "unreadable" ? (
            <p className="text-[11px] text-white/45">Storage status: {storageStatus.state} · {storageStatus.fileName}</p>
          ) : null}
          {selectedGenre !== "all" ? (
            <button
              type="button"
              onClick={() => void handleSelectGenre("all")}
              className="mt-1 rounded-full bg-accent px-5 py-2 text-xs font-bold uppercase tracking-wide text-accent-contrast cursor-pointer"
            >
              {t.reelsBackToAll}
            </button>
          ) : null}
        </div>
      ) : (
        <div
          ref={feedRef}
          tabIndex={0}
          onKeyDown={handleFeedKeyDown}
          data-testid="reels-feed"
          data-active-genre={selectedGenre}
          className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-auto bg-black focus:outline-none"
        >
          {reels.map((reel, idx) => {
            const isActive = idx === safeActiveIndex;
            const isNearby = Math.abs(idx - safeActiveIndex) <= 1;
            const hasDirectVideo =
              reel.sourceType === "direct_video" && isAllowedDirectVideoUrl(reel.videoUrl);
            const hasSocialEmbed =
              reel.sourceType !== "direct_video" && isAllowedSocialEmbedUrl(reel.embedUrl);
            const isYouTube = reel.sourceType === "youtube_shorts" && hasSocialEmbed;
            const linked = reel.linkedMedia;
            // Watch Now strictly links to the verified SosoNet movie or TV details page
            const watchHref =
              linked && isSafeInternalMediaHref(linked.href)
                ? linked.href
                : linked && linked.movieId > 0
                  ? `/${linked.mediaType}/${linked.movieId}`
                  : null;

            return (
              <article
                key={`${selectedGenre}-${reel.id}`}
                data-reel-index={idx}
                data-reel-id={reel.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(idx, el);
                  else itemRefs.current.delete(idx);
                }}
                className="relative flex h-full w-full shrink-0 snap-start snap-always items-center justify-center bg-black text-white"
              >
                {/* Full-screen video stage — fills viewport cleanly without posters or static thumbnails */}
                <div className="relative h-full w-full bg-black">
                  {hasDirectVideo && isNearby ? (
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(idx, el);
                        else videoRefs.current.delete(idx);
                      }}
                      src={reel.videoUrl!}
                      loop
                      muted={muted}
                      playsInline
                      preload={isActive ? "auto" : "metadata"}
                      onClick={() => handleVideoSurfaceTap(reel)}
                      onError={() => markReelBroken(reel.id)}
                      onDoubleClick={() => {
                        setHeartBurstId(reel.id);
                        window.setTimeout(
                          () => setHeartBurstId((cur) => (cur === reel.id ? null : cur)),
                          760,
                        );
                        void handleToggleLike(reel, true);
                      }}
                      className="h-full w-full object-cover"
                    />
                  ) : isYouTube && isNearby ? (
                    <iframe
                      ref={(el) => {
                        if (el) iframeRefs.current.set(reel.id, el);
                        else iframeRefs.current.delete(reel.id);
                      }}
                      src={buildYouTubeEmbedSrc(reel.embedUrl!)}
                      title={reel.title}
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      onLoad={(e) => {
                        const iframe = e.currentTarget;
                        const win = iframe.contentWindow;
                        if (win) {
                          try {
                            win.postMessage(
                              JSON.stringify({ event: "listening", id: reel.id }),
                              "https://www.youtube-nocookie.com",
                            );
                          } catch {
                            // Ignore postMessage race
                          }
                        }
                        if (idx === safeActiveIndex) {
                          sendYouTubeCommand(iframe, muted ? "mute" : "unMute");
                          sendYouTubeCommand(iframe, "playVideo");
                        } else {
                          sendYouTubeCommand(iframe, "pauseVideo");
                        }
                      }}
                      onError={() => markReelBroken(reel.id)}
                      className="h-full w-full border-0 bg-black"
                    />
                  ) : hasSocialEmbed && isActive ? (
                    <iframe
                      src={reel.embedUrl!}
                      title={reel.title}
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      onError={() => markReelBroken(reel.id)}
                      className="h-full w-full border-0 bg-black"
                    />
                  ) : null}

                  {/* Double-tap heart burst animation */}
                  {heartBurstId === reel.id ? (
                    <div
                      aria-hidden="true"
                      className="animate-reel-heart pointer-events-none absolute left-1/2 top-1/2 z-30"
                    >
                      <Heart className="h-24 w-24 fill-rose-500 text-rose-500 drop-shadow-2xl" />
                    </div>
                  ) : null}

                  {/* Minimal right-rail controls — clear of YouTube's bottom player bar */}
                  <div className="pointer-events-auto absolute bottom-24 right-4 z-20 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(reel)}
                      aria-label={reel.likedByUser ? t.reelsUnlike : t.reelsLike}
                      className="flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-full bg-black/50 backdrop-blur-md transition-transform active:scale-90",
                          reel.likedByUser ? "text-rose-500" : "text-white hover:bg-black/75",
                        )}
                      >
                        <Heart className={cn("h-5 w-5", reel.likedByUser && "fill-rose-500")} />
                      </span>
                      <span className="text-[11px] font-bold drop-shadow">{reel.likeCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommentsTarget({ id: reel.id, title: reel.title })}
                      aria-label={t.reelsComments}
                      className="flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/75">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <span className="text-[11px] font-bold drop-shadow">{reel.commentCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleSave(reel)}
                      aria-label={reel.savedByUser ? t.reelsSaved : t.reelsSave}
                      className="flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-full bg-black/50 backdrop-blur-md hover:bg-black/75",
                          reel.savedByUser ? "text-accent" : "text-white",
                        )}
                      >
                        <Bookmark className={cn("h-5 w-5", reel.savedByUser && "fill-accent")} />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShare(reel)}
                      aria-label={t.reelsShare}
                      className="flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/75">
                        <Share2 className="h-5 w-5" />
                      </span>
                    </button>

                    {hasDirectVideo || isYouTube ? (
                      <button
                        type="button"
                        onClick={() => setPausedReelIds((current) => {
                          const next = new Set(current);
                          if (next.has(reel.id)) next.delete(reel.id);
                          else next.add(reel.id);
                          return next;
                        })}
                        aria-label={pausedReelIds.has(reel.id) ? "Play video" : "Pause video"}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/75 cursor-pointer"
                      >
                        {pausedReelIds.has(reel.id) ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                      </button>
                    ) : null}

                    {hasDirectVideo && reel.rightsStatus === "authorized_host" ? (
                      <a
                        href={reel.videoUrl!}
                        download
                        onClick={() => trackReelEvent(reel.id, "download_click")}
                        aria-label="Download authorized video"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/75"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      aria-label={muted ? t.reelsUnmute : t.reelsMute}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/75 cursor-pointer"
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="pointer-events-none absolute bottom-16 left-4 right-20 z-20 text-left text-white drop-shadow-lg">
                    <p className="line-clamp-2 text-sm font-bold">{reel.title}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-white/80">
                      {reel.creatorName}{reel.creatorHandle ? ` · @${reel.creatorHandle}` : ""}
                    </p>
                    {reel.caption ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/85">{reel.caption}</p>
                    ) : null}
                    {linked ? (
                      <p className="mt-1 text-[11px] font-semibold text-white/90">
                        {linked.title}{linked.year ? ` · ${linked.year}` : ""}{linked.rating > 0 ? ` · ★ ${linked.rating.toFixed(1)}` : ""}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-white/65">
                      {reel.genreSlugs.slice(0, 3).join(" · ")}
                    </p>
                  </div>

                  {/* Minimal bottom Watch Now action (only when verified movie page exists) */}
                  {watchHref ? (
                    <div className="absolute bottom-4 left-4 right-16 z-20 flex flex-wrap items-center gap-2">
                      <Link
                        href={watchHref}
                        onClick={() => trackReelEvent(reel.id, "watch_now_click")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-bold uppercase tracking-wide text-accent-contrast shadow-lg hover:bg-accent-hover"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t.watchNow}
                      </Link>
                      <Link
                        href={watchHref}
                        onClick={() => trackReelEvent(reel.id, "download_click")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/35 bg-black/65 px-4 text-xs font-bold uppercase tracking-wide text-white shadow-lg backdrop-blur-md hover:bg-black/85"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Link>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
          {loadingMore ? (
            <div className="flex h-16 w-full items-center justify-center text-xs text-white/60" role="status">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading more Reels…
            </div>
          ) : null}
        </div>
      )}

      <ReelCommentsDrawer
        reelId={commentsTarget?.id ?? null}
        reelTitle={commentsTarget?.title ?? ""}
        open={Boolean(commentsTarget)}
        onClose={() => setCommentsTarget(null)}
        onCountChange={handleCommentCountChange}
      />
    </div>
  );
}
