"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TrailerModal } from "@/components/media/TrailerModal";

export function TrailerButton({
  title,
  youtubeKey,
  label = "Watch Trailer",
}: {
  title: string;
  youtubeKey: string | null;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  if (!youtubeKey) return null;

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Play className="h-4 w-4 fill-current" />
        {label}
      </Button>
      <TrailerModal
        open={open}
        onClose={() => setOpen(false)}
        title={`${title} — Trailer`}
        youtubeKey={youtubeKey}
      />
    </>
  );
}
