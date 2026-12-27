import type { Metadata } from "next";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { getServerSessionUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { normalizeReelGenre, type ReelItem } from "@/lib/reels/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reels",
  description:
    "Discover vertical 9:16 short-form social videos on SosoNet Reels — filter by Action, Comedy, Romance, Horror, Sci-Fi, and more.",
};

export default async function ReelsPage({
  searchParams,
}: {
  searchParams: Promise<{ genre?: string; reel?: string }>;
}) {
  const params = await searchParams;
  const genre = normalizeReelGenre(params.genre);
  const focusReelId = typeof params.reel === "string" && /^[a-zA-Z0-9_-]{2,80}$/.test(params.reel) ? params.reel : null;
  let userId: string | null = null;
  try {
    const user = await getServerSessionUser();
    userId = user?.id ?? null;
  } catch (error) {
    // Authentication is optional for public Reels browsing; continue as guest.
    console.error("[Reels page] Session lookup failed; rendering public feed.", {
      message: error instanceof Error ? error.message : String(error),
    });
  }

  let initialReels: ReelItem[] = [];
  let initialLoadError: string | null = null;
  try {
    initialReels = await getReelsFeed(genre, userId, focusReelId);
  } catch (error) {
    // Keep the route renderable and expose a retry state instead of letting a
    // server-side storage exception become an opaque React #441 page failure.
    console.error("[Reels page] Initial feed load failed.", {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    initialLoadError = "Reels are temporarily unavailable. Please retry or run the Reels health check.";
  }

  return (
    <ReelsFeed
      initialGenre={genre}
      initialReels={initialReels}
      initialLoadError={initialLoadError}
    />
  );
}
