import type { Metadata } from "next";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { getServerSessionUser } from "@/lib/auth/session";
import { getReelsFeed } from "@/lib/reels/feed";
import { normalizeReelGenre } from "@/lib/reels/types";
import { getShortVideoStorageDiagnostics } from "@/lib/reels/videos-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reels",
  description:
    "Discover vertical 9:16 short-form social videos on SosoNet Reels — filter by Action, Comedy, Romance, Horror, Sci-Fi, and more.",
};

export default async function ReelsPage({
  searchParams,
}: {
  searchParams: Promise<{ genre?: string }>;
}) {
  const params = await searchParams;
  const genre = normalizeReelGenre(params.genre);
  const user = await getServerSessionUser();
  const [initialReels, initialStorageStatus] = await Promise.all([
    getReelsFeed(genre, user?.id ?? null),
    getShortVideoStorageDiagnostics(),
  ]);

  return (
    <ReelsFeed
      initialGenre={genre}
      initialReels={initialReels}
      initialStorageStatus={initialStorageStatus}
    />
  );
}
