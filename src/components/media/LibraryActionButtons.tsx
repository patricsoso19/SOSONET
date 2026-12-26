"use client";

import { Bookmark, BookmarkCheck, Heart } from "lucide-react";
import { useI18n } from "@/features/i18n/I18nContext";
import { toLibraryEntryInput, useLibrary } from "@/features/library/LibraryContext";
import type { MediaSummary } from "@/lib/media-provider/types";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function LibraryActionButtons({
  media,
  compact = false,
}: {
  media: Pick<MediaSummary, "id" | "mediaType" | "title" | "posterPath" | "backdropPath" | "releaseDate" | "rating">;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const { isInBucket, toggleItem, hydrated } = useLibrary();
  const inWatchlist = hydrated && isInBucket("watchlist", media.mediaType, media.id);
  const inFavorites = hydrated && isInBucket("favorites", media.mediaType, media.id);
  const entry = toLibraryEntryInput(media);

  if (compact) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleItem("watchlist", entry);
        }}
        aria-label={
          inWatchlist
            ? `${t.removeFromWatchlistAria}: ${media.title}`
            : `${t.addToWatchlistAria}: ${media.title}`
        }
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
          inWatchlist
            ? "bg-accent text-accent-contrast"
            : "bg-black/65 text-white hover:bg-black/85",
        )}
      >
        {inWatchlist ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
      <Button
        variant={inWatchlist ? "primary" : "secondary"}
        onClick={() => toggleItem("watchlist", entry)}
      >
        {inWatchlist ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        {inWatchlist ? t.inWatchlistBtn : t.watchlistBtn}
      </Button>
      <Button
        variant="secondary"
        onClick={() => toggleItem("favorites", entry)}
        aria-pressed={inFavorites}
      >
        <Heart
          className={cn("h-4 w-4", inFavorites && "fill-rose-500 text-rose-500")}
        />
        {inFavorites ? t.favoritedBtn : t.favoriteBtn}
      </Button>
    </div>
  );
}
