import { Star } from "lucide-react";
import { formatRating } from "@/lib/format";
import { cn } from "@/lib/utils";

export function RatingBadge({
  rating,
  className,
}: {
  rating: number;
  className?: string;
}) {
  const formatted = formatRating(rating);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-md",
        className,
      )}
    >
      <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
      <span>{formatted}</span>
    </span>
  );
}
