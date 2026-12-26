"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  Eye,
  Film,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  DiscoveryJobRecord,
  IntegrationStatus,
  ReelsAnalyticsSummary,
  ReviewStatus,
  RightsStatus,
  SourcePlatform,
} from "@/lib/reels/discovery/types";
import type { ReelsStorageStatus } from "@/lib/reels/storage-adapter";
import { REEL_GENRES, type ReelGenreTag, type ReelSourceType, type StoredShortVideo } from "@/lib/reels/types";
import { cn } from "@/lib/utils";

type AdminTab =
  | "pending_review"
  | "unidentified"
  | "rights_required"
  | "approved"
  | "published"
  | "duplicate"
  | "rejected"
  | "all"
  | "discovery"
  | "add";

const RIGHTS_OPTIONS: { value: RightsStatus; label: string }[] = [
  { value: "authorized_host", label: "Authorized to host" },
  { value: "official_embed_only", label: "Authorized embed only" },
  { value: "pending_verification", label: "Pending verification" },
  { value: "permission_required", label: "Permission required" },
  { value: "rights_expired", label: "Rights expired" },
  { value: "unauthorized_blocked", label: "Rejected / unauthorized" },
];

const GENRE_TAGS: ReelGenreTag[] = REEL_GENRES.filter(
  (g): g is { slug: ReelGenreTag; label: string; tmdbMovieGenreId: number | null; tmdbTvGenreId: number | null } =>
    g.slug !== "all",
).map((g) => g.slug);

interface TmdbSearchResult {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  releaseDate: string | null;
  rating: number;
  posterPath: string | null;
  backdropPath: string | null;
}

export function AdminReelsConsole({
  initialAuthenticated,
  adminConfigured,
}: {
  initialAuthenticated: boolean;
  adminConfigured: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("pending_review");
  const [videos, setVideos] = useState<StoredShortVideo[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [jobs, setJobs] = useState<DiscoveryJobRecord[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [sourceEnabledMap, setSourceEnabledMap] = useState<Partial<Record<SourcePlatform, boolean>>>({});
  const [storageStatus, setStorageStatus] = useState<ReelsStorageStatus | null>(null);
  const [summary, setSummary] = useState<ReelsAnalyticsSummary | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  // Per-reel TMDB matcher state
  const [matchQueryByReel, setMatchQueryByReel] = useState<Record<string, string>>({});
  const [matchTypeByReel, setMatchTypeByReel] = useState<Record<string, "movie" | "tv">>({});
  const [matchResultsByReel, setMatchResultsByReel] = useState<Record<string, TmdbSearchResult[]>>({});
  const [rightsDraftByReel, setRightsDraftByReel] = useState<Record<string, RightsStatus>>({});
  const [genresDraftByReel, setGenresDraftByReel] = useState<Record<string, ReelGenreTag[]>>({});

  // Discovery form
  const [discQuery, setDiscQuery] = useState("iconic movie scene");
  const [discGenre, setDiscGenre] = useState<ReelGenreTag | "all">("all");
  const [discPlatforms, setDiscPlatforms] = useState<SourcePlatform[]>(["youtube_shorts_api"]);
  const [discAutoPublish, setDiscAutoPublish] = useState(false);
  const [discMaxResults, setDiscMaxResults] = useState(8);
  const [runningDiscovery, setRunningDiscovery] = useState(false);

  // Add manual video form
  const [newSourceType, setNewSourceType] = useState<ReelSourceType>("youtube_shorts");
  const [newTitle, setNewTitle] = useState("");
  const [newCaption, setNewCaption] = useState("");
  const [newCreatorName, setNewCreatorName] = useState("");
  const [newCreatorHandle, setNewCreatorHandle] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newThumbnailUrl, setNewThumbnailUrl] = useState("");
  const [newGenres, setNewGenres] = useState<ReelGenreTag[]>(["action"]);
  const [newRightsStatus, setNewRightsStatus] = useState<RightsStatus>("official_embed_only");
  const [newRightsBasis, setNewRightsBasis] = useState("Official embed verified by administrator.");
  const [newAutoPublish, setNewAutoPublish] = useState(false);
  const [newTmdbQuery, setNewTmdbQuery] = useState("");
  const [newTmdbType, setNewTmdbType] = useState<"movie" | "tv">("movie");
  const [newTmdbResults, setNewTmdbResults] = useState<TmdbSearchResult[]>([]);
  const [newLinked, setNewLinked] = useState<TmdbSearchResult | null>(null);
  const [newDownloadUrl, setNewDownloadUrl] = useState("");
  const [submittingNew, setSubmittingNew] = useState(false);

  const flash = useCallback((type: "ok" | "err", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice((cur) => (cur?.text === text ? null : cur)), 5000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [reelsRes, discRes, analyticsRes, sourcesRes] = await Promise.all([
        fetch("/api/admin/reels?filter=all", { cache: "no-store" }),
        fetch("/api/admin/reels/discover", { cache: "no-store" }),
        fetch("/api/admin/reels/analytics", { cache: "no-store" }),
        fetch("/api/admin/reels/sources", { cache: "no-store" }),
      ]);

      if (reelsRes.status === 401 || discRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      if (reelsRes.ok) {
        const data = (await reelsRes.json()) as {
          videos?: StoredShortVideo[];
          counts?: Record<string, number>;
          storageStatus?: ReelsStorageStatus;
        };
        setVideos(Array.isArray(data.videos) ? data.videos : []);
        setCounts(data.counts ?? {});
        if (data.storageStatus) setStorageStatus(data.storageStatus);
      }

      if (discRes.ok) {
        const data = (await discRes.json()) as {
          jobs?: DiscoveryJobRecord[];
          integrations?: IntegrationStatus[];
        };
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setIntegrations(Array.isArray(data.integrations) ? data.integrations : []);
      }

      if (analyticsRes.ok) {
        const data = (await analyticsRes.json()) as { summary?: ReelsAnalyticsSummary };
        if (data.summary) setSummary(data.summary);
      }

      if (sourcesRes.ok) {
        const data = (await sourcesRes.json()) as { enabledMap?: Partial<Record<SourcePlatform, boolean>> };
        if (data.enabledMap) setSourceEnabledMap(data.enabledMap);
      }
    } catch {
      flash("err", "Failed to load admin Reels data.");
    } finally {
      setLoadingData(false);
    }
  }, [flash]);

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    void (async () => {
      try {
        const [reelsRes, discRes, analyticsRes, sourcesRes] = await Promise.all([
          fetch("/api/admin/reels?filter=all", { cache: "no-store" }),
          fetch("/api/admin/reels/discover", { cache: "no-store" }),
          fetch("/api/admin/reels/analytics", { cache: "no-store" }),
          fetch("/api/admin/reels/sources", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (reelsRes.status === 401 || discRes.status === 401) {
          setAuthenticated(false);
          return;
        }
        if (reelsRes.ok) {
          const data = (await reelsRes.json()) as {
            videos?: StoredShortVideo[];
            counts?: Record<string, number>;
            storageStatus?: ReelsStorageStatus;
          };
          if (!cancelled) {
            setVideos(Array.isArray(data.videos) ? data.videos : []);
            setCounts(data.counts ?? {});
            if (data.storageStatus) setStorageStatus(data.storageStatus);
          }
        }
        if (discRes.ok) {
          const data = (await discRes.json()) as {
            jobs?: DiscoveryJobRecord[];
            integrations?: IntegrationStatus[];
          };
          if (!cancelled) {
            setJobs(Array.isArray(data.jobs) ? data.jobs : []);
            setIntegrations(Array.isArray(data.integrations) ? data.integrations : []);
          }
        }
        if (analyticsRes.ok) {
          const data = (await analyticsRes.json()) as { summary?: ReelsAnalyticsSummary };
          if (!cancelled && data.summary) setSummary(data.summary);
        }
        if (sourcesRes.ok) {
          const data = (await sourcesRes.json()) as { enabledMap?: Partial<Record<SourcePlatform, boolean>> };
          if (!cancelled && data.enabledMap) setSourceEnabledMap(data.enabledMap);
        }
      } catch {
        if (!cancelled) flash("err", "Failed to load admin Reels data.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authenticated, flash]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setAuthError(data?.error ?? "Invalid credentials.");
        return;
      }
      setPassword("");
      setAuthenticated(true);
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setVideos([]);
  };

  const handlePatch = async (id: string, payload: Record<string, unknown>, okMessage: string) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/reels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        flash("err", data?.error ?? "Update failed.");
        return;
      }
      flash("ok", okMessage);
      await loadAll();
    } catch {
      flash("err", "Network error while updating Reel.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reels?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        flash("err", "Could not delete Reel.");
        return;
      }
      flash("ok", "Reel deleted.");
      await loadAll();
    } catch {
      flash("err", "Network error while deleting Reel.");
    } finally {
      setBusyId(null);
    }
  };

  const handleTmdbLookup = async (
    query: string,
    type: "movie" | "tv",
    onResults: (items: TmdbSearchResult[]) => void,
  ) => {
    if (query.trim().length < 2) {
      flash("err", "Enter at least 2 characters to search TMDB.");
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/tmdb-lookup?type=${type}&q=${encodeURIComponent(query.trim())}`,
        { cache: "no-store" },
      );
      const data = (await res.json().catch(() => null)) as {
        results?: TmdbSearchResult[];
        error?: string;
      } | null;
      if (!res.ok) {
        flash("err", data?.error ?? "TMDB lookup failed.");
        return;
      }
      onResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      flash("err", "Network error during TMDB lookup.");
    }
  };

  const handleRunDiscovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (discPlatforms.length === 0) {
      flash("err", "Select at least one authorized platform.");
      return;
    }
    setRunningDiscovery(true);
    try {
      const res = await fetch("/api/admin/reels/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: discQuery,
          genreFilter: discGenre,
          platforms: discPlatforms,
          autoPublishEnabled: discAutoPublish,
          maxResultsPerPlatform: discMaxResults,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        job?: DiscoveryJobRecord;
        error?: string;
      } | null;
      if (!res.ok) {
        flash("err", data?.error ?? "Discovery job failed.");
        return;
      }
      flash(
        data?.job?.status === "completed" ? "ok" : "err",
        `Discovery job finished (${data?.job?.status}): ${data?.job?.discoveredCount ?? 0} discovered, ${data?.job?.duplicateCount ?? 0} duplicates.`,
      );
      await loadAll();
    } catch {
      flash("err", "Network error running discovery.");
    } finally {
      setRunningDiscovery(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setBusyId(jobId);
    try {
      const res = await fetch("/api/admin/reels/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry", jobId }),
      });
      const data = (await res.json().catch(() => null)) as {
        job?: DiscoveryJobRecord;
        error?: string;
      } | null;
      if (!res.ok) {
        flash("err", data?.error ?? "Retry failed.");
        return;
      }
      flash("ok", `Retry job ${data?.job?.id} completed with status: ${data?.job?.status}.`);
      await loadAll();
    } catch {
      flash("err", "Network error retrying job.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNew(true);
    try {
      const payload = {
        sourceType: newSourceType,
        videoUrl: newSourceType === "direct_video" ? newMediaUrl.trim() : null,
        embedUrl: newSourceType !== "direct_video" ? newMediaUrl.trim() : null,
        thumbnailUrl: newThumbnailUrl.trim() || null,
        creatorName: newCreatorName.trim(),
        creatorHandle: newCreatorHandle.trim() || null,
        title: newTitle.trim(),
        caption: newCaption.trim(),
        genreSlugs: newGenres.length > 0 ? newGenres : ["drama"],
        rightsStatus: newRightsStatus,
        rightsBasis: newRightsBasis.trim(),
        status: newAutoPublish ? "published" : "draft",
        autoPublish: newAutoPublish,
        linkedMedia: newLinked
          ? {
              mediaType: newLinked.mediaType,
              movieId: newLinked.id,
              title: newLinked.title,
              year: newLinked.releaseDate ? newLinked.releaseDate.slice(0, 4) : "TBA",
              rating: newLinked.rating ?? 0,
              posterPath: newLinked.posterPath,
              backdropPath: newLinked.backdropPath,
              href: `/${newLinked.mediaType}/${newLinked.id}`,
              watchNowUrl: `/${newLinked.mediaType}/${newLinked.id}`,
              downloadUrl: newDownloadUrl.trim() || null,
            }
          : null,
      };
      const res = await fetch("/api/admin/reels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        outcome?: ReviewStatus;
      } | null;
      if (!res.ok) {
        flash("err", data?.error ?? "Failed to add video.");
        return;
      }
      flash("ok", `Video processed with status: ${data?.outcome ?? "saved"}.`);
      setNewTitle("");
      setNewCaption("");
      setNewMediaUrl("");
      setNewThumbnailUrl("");
      setNewDownloadUrl("");
      setNewLinked(null);
      setActiveTab(data?.outcome === "published" ? "published" : "pending_review");
      await loadAll();
    } catch {
      flash("err", "Network error while saving video.");
    } finally {
      setSubmittingNew(false);
    }
  };

  if (!authenticated) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center">
        <div className="rounded-3xl border border-border bg-surface p-7 shadow-xl">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-text">Reels Admin Console</h1>
              <p className="text-xs text-text-muted">Server-side authenticated curation &amp; discovery</p>
            </div>
          </div>

          {!adminConfigured ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              <p className="font-semibold">Admin authentication is not configured yet.</p>
              <p className="mt-1 opacity-90">
                Set <code className="font-mono">ADMIN_PASSWORD</code> (6+ characters) and{" "}
                <code className="font-mono">ADMIN_SESSION_SECRET</code> (16+ characters) in your server
                environment, then reload this page.
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-text">
                  Admin Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-text focus:border-accent focus:outline-none"
                />
              </div>
              {authError ? (
                <p role="alert" className="text-xs font-medium text-red-400">
                  {authError}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const filteredVideos =
    activeTab === "all"
      ? videos
      : videos.filter(
          (v) =>
            (v.reviewStatus ?? (v.status === "published" ? "published" : "pending_review")) ===
            activeTab,
        );

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: "pending_review", label: "Pending Review", count: counts.pending_review ?? 0 },
    { id: "unidentified", label: "Unidentified", count: counts.unidentified ?? 0 },
    { id: "rights_required", label: "Rights Needed", count: counts.rights_required ?? 0 },
    { id: "approved", label: "Approved", count: counts.approved ?? 0 },
    { id: "published", label: "Published", count: counts.published ?? 0 },
    { id: "duplicate", label: "Duplicates", count: counts.duplicate ?? 0 },
    { id: "rejected", label: "Rejected", count: counts.rejected ?? 0 },
    { id: "all", label: "All", count: counts.all ?? videos.length },
    { id: "discovery", label: "Discovery & Jobs", count: jobs.length },
    { id: "add", label: "Add Video" },
  ];

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text sm:text-3xl">
            Reels Discovery &amp; Review Console
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Verify rights, confirm AI movie matches, manage authorized sources, and retry discovery jobs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/reels"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-text hover:border-accent/50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Reels Feed
          </Link>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loadingData}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-text hover:border-accent/50 cursor-pointer"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loadingData && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium",
            notice.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300",
          )}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {/* Storage Honesty Banner */}
      {storageStatus && !storageStatus.durableInServerless ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-bold">Persistence Status: {storageStatus.backend}</p>
            <p className="mt-0.5 opacity-90">{storageStatus.notes}</p>
          </div>
        </div>
      ) : null}

      {/* KPI Cards */}
      {summary ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { label: "Discovered", value: summary.totalDiscovered },
            { label: "Published", value: summary.totalPublished },
            { label: "Pending Review", value: summary.totalPendingReview },
            { label: "Rights Needed", value: summary.totalRightsRequired },
            { label: "Views", value: summary.totalViews },
            { label: "Watch Now Clicks", value: summary.totalWatchNowClicks },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-border bg-surface px-4 py-3"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                {stat.label}
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-text">{stat.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Tab Bar */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                active
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-surface text-text-muted hover:border-accent/40 hover:text-text",
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active ? "bg-black/20" : "bg-surface-elevated text-text",
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Discovery & Jobs Tab */}
      {activeTab === "discovery" ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            <form
              onSubmit={(e) => void handleRunDiscovery(e)}
              className="space-y-4 rounded-3xl border border-border bg-surface p-5"
            >
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text">
                <Sparkles className="h-4 w-4 text-accent" />
                Run Discovery Pipeline
              </h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Search Query</label>
                <input
                  type="text"
                  value={discQuery}
                  onChange={(e) => setDiscQuery(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-text">Genre</label>
                  <select
                    value={discGenre}
                    onChange={(e) => setDiscGenre(e.target.value as ReelGenreTag | "all")}
                    className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent focus:outline-none"
                  >
                    <option value="all">All Genres</option>
                    {GENRE_TAGS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-text">Max Results</label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={discMaxResults}
                    onChange={(e) => setDiscMaxResults(Number(e.target.value) || 8)}
                    className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-text">Authorized Sources</p>
                <div className="space-y-1.5">
                  {(
                    [
                      ["youtube_shorts_api", "YouTube Data API v3 (embed only)"],
                      ["licensed_provider", "Licensed Provider Feed"],
                      ["tiktok_official_api", "TikTok Official API"],
                      ["instagram_graph_api", "Instagram Graph API"],
                      ["facebook_video_api", "Facebook Video API"],
                    ] as [SourcePlatform, string][]
                  ).map(([id, label]) => {
                    const checked = discPlatforms.includes(id);
                    return (
                      <label
                        key={id}
                        className="flex items-center gap-2 rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDiscPlatforms((prev) =>
                              checked ? prev.filter((p) => p !== id) : [...prev, id],
                            )
                          }
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={discAutoPublish}
                  onChange={(e) => setDiscAutoPublish(e.target.checked)}
                />
                <span>Auto-publish ONLY high-confidence matches with verified rights</span>
              </label>
              <button
                type="submit"
                disabled={runningDiscovery}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                {runningDiscovery ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Run Discovery Now
              </button>
            </form>

            <div className="space-y-3 rounded-3xl border border-border bg-surface p-5">
              <h2 className="font-display text-base font-bold text-text">Integration Status</h2>
              <div className="space-y-2">
                {integrations.map((item) => {
                  const isSource = item.category === "video_source";
                  const platformId = item.id as SourcePlatform;
                  const enabled = sourceEnabledMap[platformId] !== false;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-bg p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-text">{item.name}</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                              item.configured
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-slate-500/15 text-text-muted",
                            )}
                          >
                            {item.configured ? item.mode : "not configured"}
                          </span>
                          {isSource ? (
                            <button
                              type="button"
                              onClick={() => {
                                const next = !enabled;
                                setSourceEnabledMap((prev) => ({ ...prev, [platformId]: next }));
                                void fetch("/api/admin/reels/sources", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ platform: platformId, enabled: next }),
                                })
                                  .then((res) => {
                                    if (res.ok) {
                                      flash("ok", `${item.name} ${next ? "enabled" : "disabled"}.`);
                                    } else {
                                      setSourceEnabledMap((prev) => ({ ...prev, [platformId]: enabled }));
                                      flash("err", `Could not update ${item.name}.`);
                                    }
                                  })
                                  .catch(() => {
                                    setSourceEnabledMap((prev) => ({ ...prev, [platformId]: enabled }));
                                    flash("err", `Network error updating ${item.name}.`);
                                  });
                              }}
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer",
                                enabled
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                                  : "border-border bg-surface text-text-muted",
                              )}
                            >
                              {enabled ? "On" : "Off"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-text-muted">{item.notes}</p>
                      {item.missingEnvVars.length > 0 ? (
                        <p className="mt-1 font-mono text-[10px] text-amber-400">
                          Missing: {item.missingEnvVars.join(", ")}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <h2 className="font-display text-lg font-bold text-text">Discovery Job History</h2>
            {jobs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center text-sm text-text-muted">
                No discovery jobs have been run yet.
              </div>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  className="space-y-2.5 rounded-2xl border border-border bg-surface p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-text">{job.id}</span>
                      <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] uppercase text-text-muted">
                        {job.trigger}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          job.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : job.status === "partial"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-red-500/15 text-red-400",
                        )}
                      >
                        {job.status}
                      </span>
                    </div>
                    {(job.status === "failed" || job.status === "partial") ? (
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => void handleRetryJob(job.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Retry Job
                      </button>
                    ) : null}
                  </div>
                  <p className="text-text-muted">
                    Query: <span className="font-semibold text-text">{job.query}</span> · Genre:{" "}
                    {job.genreFilter} · Platforms: {job.platforms.join(", ")} · Quota:{" "}
                    {job.quotaUsed}
                  </p>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span>Discovered: {job.discoveredCount}</span>
                    <span>Published: {job.publishedCount}</span>
                    <span>Review: {job.pendingReviewCount}</span>
                    <span>Unidentified: {job.unidentifiedCount}</span>
                    <span>Rights: {job.rightsRequiredCount}</span>
                    <span>Duplicates: {job.duplicateCount}</span>
                    <span>Rejected: {job.rejectedTrailerOrRightsCount}</span>
                    <span>Failed: {job.failedCount}</span>
                  </div>
                  {job.errors.length > 0 ? (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-2.5 text-[11px] text-red-300">
                      {job.errors.map((err, i) => (
                        <p key={i}>{err}</p>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-[10px] text-text-muted">
                    Started {new Date(job.startedAt).toLocaleString()}
                    {typeof job.retryCount === "number" && job.retryCount > 0
                      ? ` · Retry #${job.retryCount}`
                      : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === "add" ? (
        <form
          onSubmit={(e) => void handleAddManual(e)}
          className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-border bg-surface p-6"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text">
            <Plus className="h-4 w-4 text-accent" />
            Add Authorized Short Movie Scene
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Source Type</label>
              <select
                value={newSourceType}
                onChange={(e) => setNewSourceType(e.target.value as ReelSourceType)}
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              >
                <option value="youtube_shorts">YouTube Official Embed</option>
                <option value="tiktok_embed">TikTok Official Embed</option>
                <option value="instagram_embed">Instagram Official Embed</option>
                <option value="facebook_embed">Facebook Official Embed</option>
                <option value="direct_video">Direct Authorized Video</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Rights Status</label>
              <select
                value={newRightsStatus}
                onChange={(e) => setNewRightsStatus(e.target.value as RightsStatus)}
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              >
                {RIGHTS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-text">
              {newSourceType === "direct_video" ? "Direct Video URL" : "Official HTTPS Embed URL"}
            </label>
            <input
              type="url"
              value={newMediaUrl}
              onChange={(e) => setNewMediaUrl(e.target.value)}
              required
              placeholder={
                newSourceType === "direct_video"
                  ? "https://cdn.example.com/scene.mp4"
                  : "https://www.youtube-nocookie.com/embed/VIDEO_ID"
              }
              className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Scene Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Creator Name</label>
              <input
                type="text"
                value={newCreatorName}
                onChange={(e) => setNewCreatorName(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Creator Handle (optional)</label>
              <input
                type="text"
                value={newCreatorHandle}
                onChange={(e) => setNewCreatorHandle(e.target.value)}
                placeholder="@creator"
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Thumbnail URL (optional)</label>
              <input
                type="url"
                value={newThumbnailUrl}
                onChange={(e) => setNewThumbnailUrl(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-text">Caption</label>
            <textarea
              value={newCaption}
              onChange={(e) => setNewCaption(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-border bg-bg p-3 text-sm text-text"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-text">Rights Basis / Documentation</label>
            <input
              type="text"
              value={newRightsBasis}
              onChange={(e) => setNewRightsBasis(e.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-text">Genres</p>
            <div className="flex flex-wrap gap-1.5">
              {GENRE_TAGS.map((g) => {
                const selected = newGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setNewGenres((prev) =>
                        selected ? prev.filter((x) => x !== g) : [...prev.slice(0, 4), g],
                      )
                    }
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase cursor-pointer",
                      selected
                        ? "border-accent bg-accent text-accent-contrast"
                        : "border-border bg-bg text-text-muted",
                    )}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-bg p-4">
            <p className="text-xs font-semibold text-text">Link Verified TMDB Movie / TV Show (optional)</p>
            <div className="flex gap-2">
              <select
                value={newTmdbType}
                onChange={(e) => setNewTmdbType(e.target.value as "movie" | "tv")}
                className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs text-text"
              >
                <option value="movie">Movie</option>
                <option value="tv">TV Show</option>
              </select>
              <input
                type="text"
                value={newTmdbQuery}
                onChange={(e) => setNewTmdbQuery(e.target.value)}
                placeholder="Search TMDB title..."
                className="h-9 flex-1 rounded-xl border border-border bg-surface px-3 text-xs text-text"
              />
              <button
                type="button"
                onClick={() =>
                  void handleTmdbLookup(newTmdbQuery, newTmdbType, setNewTmdbResults)
                }
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-surface-elevated px-3 text-xs font-semibold text-text cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                Search
              </button>
            </div>
            {newLinked ? (
              <p className="text-xs text-emerald-400">
                Linked: <strong>{newLinked.title}</strong> ({newLinked.mediaType} #{newLinked.id})
                <button
                  type="button"
                  onClick={() => setNewLinked(null)}
                  className="ml-2 underline text-text-muted cursor-pointer"
                >
                  Clear
                </button>
              </p>
            ) : null}
            {newTmdbResults.length > 0 ? (
              <div className="max-h-40 space-y-1 overflow-y-auto pt-1">
                {newTmdbResults.map((r) => (
                  <button
                    key={`${r.mediaType}-${r.id}`}
                    type="button"
                    onClick={() => {
                      setNewLinked(r);
                      setNewTmdbResults([]);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-3 py-1.5 text-left text-xs hover:border-accent cursor-pointer"
                  >
                    <span className="font-semibold text-text">{r.title}</span>
                    <span className="text-text-muted">
                      {r.mediaType} · {r.releaseDate?.slice(0, 4) ?? "TBA"}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-text-muted">
                Authorized Download URL (leave blank unless legally authorized)
              </label>
              <input
                type="url"
                value={newDownloadUrl}
                onChange={(e) => setNewDownloadUrl(e.target.value)}
                className="h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs text-text"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={newAutoPublish}
              onChange={(e) => setNewAutoPublish(e.target.checked)}
            />
            <span>Publish immediately if rights &amp; confidence gates pass</span>
          </label>

          <button
            type="submit"
            disabled={submittingNew}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {submittingNew ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Submit Short Video
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {filteredVideos.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-surface p-12 text-center text-sm text-text-muted">
              No videos in &ldquo;{activeTab.replace(/_/g, " ")}&rdquo;.
            </div>
          ) : (
            filteredVideos.map((video) => {
              const rs = video.reviewStatus ?? (video.status === "published" ? "published" : "pending_review");
              const rightsVal = rightsDraftByReel[video.id] ?? video.rightsStatus ?? "pending_verification";
              const genresVal = genresDraftByReel[video.id] ?? video.genreSlugs;
              const matchType = matchTypeByReel[video.id] ?? "movie";
              const matchQuery = matchQueryByReel[video.id] ?? "";
              const matchResults = matchResultsByReel[video.id] ?? [];
              const showPreview = previewId === video.id;

              return (
                <div
                  key={video.id}
                  className="space-y-4 rounded-3xl border border-border bg-surface p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-[10px] font-bold uppercase text-text">
                          {rs.replace(/_/g, " ")}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                            video.rightsStatus === "authorized_host" ||
                              video.rightsStatus === "official_embed_only"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400",
                          )}
                        >
                          {video.rightsStatus ?? "pending_verification"}
                        </span>
                        {video.aiConfidenceLevel ? (
                          <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-accent">
                            AI: {video.aiConfidenceLevel} ({((video.aiConfidence ?? 0) * 100).toFixed(0)}%)
                          </span>
                        ) : null}
                        {video.duplicateOfReelId ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                            <Copy className="h-3 w-3" /> Dup of {video.duplicateOfReelId}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-display text-lg font-bold text-text">{video.title}</h3>
                      <p className="text-xs text-text-muted">
                        {video.creatorName} {video.creatorHandle ? `(${video.creatorHandle})` : ""} ·{" "}
                        {video.sourcePlatform ?? video.sourceType}
                      </p>
                      {video.caption ? (
                        <p className="text-xs text-text/90">{video.caption}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewId(showPreview ? null : video.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-bg px-2.5 text-xs font-semibold text-text hover:border-accent cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {showPreview ? "Hide Preview" : "Preview"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === video.id}
                        onClick={() =>
                          void handlePatch(
                            video.id,
                            { action: "reidentify" },
                            "Re-ran AI identification.",
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-bg px-2.5 text-xs font-semibold text-text hover:border-accent cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Re-identify
                      </button>
                      <button
                        type="button"
                        disabled={busyId === video.id}
                        onClick={() => void handleDelete(video.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {showPreview ? (
                    <div className="mx-auto aspect-[9/16] max-h-[380px] w-full max-w-[240px] overflow-hidden rounded-2xl border border-border bg-black">
                      {video.sourceType === "direct_video" && video.videoUrl ? (
                        <video src={video.videoUrl} controls className="h-full w-full object-cover" />
                      ) : video.embedUrl ? (
                        <iframe
                          src={video.embedUrl}
                          title={video.title}
                          allow="autoplay; encrypted-media; picture-in-picture"
                          className="h-full w-full border-0"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-4 text-center text-xs text-text-muted">
                          No playable URL/embed available.
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="grid gap-4 md:grid-cols-2">
                    {/* Linked Movie & AI Evidence */}
                    <div className="space-y-2 rounded-2xl border border-border bg-bg p-3.5 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-text">
                        <Film className="h-3.5 w-3.5 text-accent" />
                        Movie Match
                      </p>
                      {video.linkedMedia ? (
                        <p className="text-text">
                          Matched:{" "}
                          <Link href={video.linkedMedia.href} className="font-bold text-accent hover:underline">
                            {video.linkedMedia.title}
                          </Link>{" "}
                          ({video.linkedMedia.year}, {video.linkedMedia.mediaType} #{video.linkedMedia.movieId})
                        </p>
                      ) : (
                        <p className="flex items-center gap-1 text-amber-400">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          No verified movie match yet.
                        </p>
                      )}
                      {video.aiReasoning ? (
                        <p className="text-[11px] text-text-muted">{video.aiReasoning}</p>
                      ) : null}
                      {video.aiEvidence && video.aiEvidence.length > 0 ? (
                        <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-text-muted">
                          {video.aiEvidence.map((ev, i) => (
                            <li key={i}>{ev}</li>
                          ))}
                        </ul>
                      ) : null}
                      <div className="flex gap-1.5 pt-1">
                        <select
                          value={matchType}
                          onChange={(e) =>
                            setMatchTypeByReel((prev) => ({
                              ...prev,
                              [video.id]: e.target.value as "movie" | "tv",
                            }))
                          }
                          className="h-8 rounded-lg border border-border bg-surface px-2 text-[11px] text-text"
                        >
                          <option value="movie">Movie</option>
                          <option value="tv">TV</option>
                        </select>
                        <input
                          type="text"
                          value={matchQuery}
                          onChange={(e) =>
                            setMatchQueryByReel((prev) => ({ ...prev, [video.id]: e.target.value }))
                          }
                          placeholder="Correct TMDB match..."
                          className="h-8 flex-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] text-text"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleTmdbLookup(matchQuery, matchType, (items) =>
                              setMatchResultsByReel((prev) => ({ ...prev, [video.id]: items })),
                            )
                          }
                          className="h-8 rounded-lg bg-surface-elevated px-2.5 text-[11px] font-semibold text-text cursor-pointer"
                        >
                          Find
                        </button>
                      </div>
                      {matchResults.length > 0 ? (
                        <div className="space-y-1 pt-1">
                          {matchResults.slice(0, 4).map((r) => (
                            <button
                              key={`${r.mediaType}-${r.id}`}
                              type="button"
                              onClick={() =>
                                void handlePatch(
                                  video.id,
                                  {
                                    action: "update_match",
                                    linkedMedia: {
                                      mediaType: r.mediaType,
                                      movieId: r.id,
                                      title: r.title,
                                      year: r.releaseDate ? r.releaseDate.slice(0, 4) : "TBA",
                                      rating: r.rating ?? 0,
                                      posterPath: r.posterPath,
                                      backdropPath: r.backdropPath,
                                      href: `/${r.mediaType}/${r.id}`,
                                      watchNowUrl: `/${r.mediaType}/${r.id}`,
                                      downloadUrl: video.linkedMedia?.downloadUrl ?? null,
                                    },
                                  },
                                  `Linked to ${r.title}.`,
                                )
                              }
                              className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-1 text-left text-[11px] hover:border-accent cursor-pointer"
                            >
                              <span className="font-semibold text-text">{r.title}</span>
                              <span className="text-text-muted">{r.releaseDate?.slice(0, 4) ?? "TBA"}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Rights & Genres */}
                    <div className="space-y-2.5 rounded-2xl border border-border bg-bg p-3.5 text-xs">
                      <label className="block font-bold text-text">Usage Rights</label>
                      <select
                        value={rightsVal}
                        onChange={(e) =>
                          setRightsDraftByReel((prev) => ({
                            ...prev,
                            [video.id]: e.target.value as RightsStatus,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-text"
                      >
                        {RIGHTS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-text-muted">{video.rightsBasis ?? "No rights note."}</p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {GENRE_TAGS.map((g) => {
                          const selected = genresVal.includes(g);
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                setGenresDraftByReel((prev) => {
                                  const cur = prev[video.id] ?? video.genreSlugs;
                                  const next = selected
                                    ? cur.filter((x) => x !== g)
                                    : [...cur.slice(0, 4), g];
                                  return { ...prev, [video.id]: next.length > 0 ? next : [g] };
                                })
                              }
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase cursor-pointer",
                                selected
                                  ? "border-accent bg-accent text-accent-contrast"
                                  : "border-border bg-surface text-text-muted",
                              )}
                            >
                              {g}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={busyId === video.id}
                        onClick={() =>
                          void handlePatch(
                            video.id,
                            {
                              action: "verify_rights",
                              rightsStatus: rightsVal,
                              genreSlugs: genresVal,
                            },
                            "Saved rights and genres.",
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-elevated px-3 text-[11px] font-semibold text-text hover:bg-border cursor-pointer"
                      >
                        Save Rights &amp; Genres
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      disabled={busyId === video.id}
                      onClick={() =>
                        void handlePatch(
                          video.id,
                          { action: "approve", reviewStatus: "approved", rightsStatus: rightsVal },
                          "Reel approved.",
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === video.id}
                      onClick={() =>
                        void handlePatch(
                          video.id,
                          {
                            action: "publish",
                            reviewStatus: "published",
                            status: "published",
                            rightsStatus: rightsVal,
                          },
                          "Reel published.",
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-bold text-accent-contrast hover:bg-accent-hover cursor-pointer"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Publish
                    </button>
                    {video.status === "published" ? (
                      <button
                        type="button"
                        disabled={busyId === video.id}
                        onClick={() =>
                          void handlePatch(
                            video.id,
                            { action: "unpublish", reviewStatus: "approved", status: "draft" },
                            "Reel unpublished.",
                          )
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-bg px-3 text-xs font-semibold text-text cursor-pointer"
                      >
                        Unpublish
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyId === video.id}
                      onClick={() =>
                        void handlePatch(
                          video.id,
                          { action: "reject", reviewStatus: "rejected", status: "draft" },
                          "Reel rejected.",
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-bold text-red-400 hover:bg-red-500/20 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>

                  {video.adminDecisions && video.adminDecisions.length > 0 ? (
                    <p className="text-[10px] text-text-muted">
                      Last admin action: <strong>{video.adminDecisions[0]!.action}</strong>{" "}
                      ({new Date(video.adminDecisions[0]!.timestamp).toLocaleString()})
                      {video.adminDecisions[0]!.note ? ` — ${video.adminDecisions[0]!.note}` : ""}
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
