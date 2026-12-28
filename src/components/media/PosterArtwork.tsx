import Image from "next/image";
import { isTmdbImageUrl } from "@/lib/format";

/**
 * Shared poster renderer. Callers choose contain for complete artwork or cover
 * when a category requires a filled frame without empty bars.
 */
export function PosterArtwork({
  src,
  alt,
  isLandscape = false,
  priority = false,
  sizes,
  className = "",
  fit = "contain",
  coverZoom = false,
}: {
  src: string;
  alt: string;
  isLandscape?: boolean;
  priority?: boolean;
  sizes: string;
  className?: string;
  fit?: "contain" | "cover";
  /** Slightly trims black padding embedded inside source thumbnails. */
  coverZoom?: boolean;
}) {
  const unoptimized = !isTmdbImageUrl(src);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-surface-elevated ${className}`}>
      {isLandscape && fit === "contain" ? (
        <>
          <Image
            src={src}
            alt=""
            aria-hidden="true"
            fill
            unoptimized={unoptimized}
            sizes={sizes}
            className="scale-125 object-cover opacity-70 blur-2xl"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/20" />
        </>
      ) : null}
      <Image
        src={src}
        alt={alt}
        fill
        preload={priority}
        unoptimized={unoptimized}
        sizes={sizes}
        className={`${fit === "cover" ? `object-cover object-center ${coverZoom ? "scale-[1.12]" : ""}` : "object-contain"} ${isLandscape && fit === "contain" ? "relative z-[1] drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]" : ""}`}
      />
    </div>
  );
}
