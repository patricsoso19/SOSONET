"use client";

import { useEffect } from "react";
import { toLibraryEntryInput, useLibrary } from "./LibraryContext";
import type { MediaSummary } from "@/lib/media-provider/types";

export function HistoryTracker({
  media,
}: {
  media: Pick<MediaSummary, "id" | "mediaType" | "title" | "posterPath" | "backdropPath" | "releaseDate" | "rating">;
}) {
  const { recordView } = useLibrary();

  useEffect(() => {
    recordView(toLibraryEntryInput(media));
    // Track once per title identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.mediaType, media.id]);

  return null;
}
