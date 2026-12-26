import type { Metadata } from "next";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { getServerSessionUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { normalizeReelGenre } from "@/lib/reels/types";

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
  const user = await getServerSessionUser();
  const initialReels = await getReelsFeed(genre, user?.id ?? null, focusReelId);

  return <ReelsFeed initialGenre={genre} initialReels={initialReels} />;
}
