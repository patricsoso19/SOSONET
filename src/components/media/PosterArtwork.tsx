import Image from "next/image";
import { isTmdbImageUrl } from "@/lib/format";

/**
 * Shared poster renderer. Landscape source artwork is never stretched or cropped:
 * it is contained in the portrait canvas while a softened, image-derived layer
 * fills the surrounding canvas. Portrait assets are also contained to preserve
 * their complete original artwork.
 */
export function PosterArtwork({
  src,
  alt,
  isLandscape = false,
  priority = false,
  sizes,
  className = "",
  fit = "contain",
}: {
  src: string;
  alt: string;
  isLandscape?: boolean;
  priority?: boolean;
  sizes: string;
  className?: string;
  fit?: "contain" | "cover";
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
        className={`${fit === "cover" ? "object-cover" : "object-contain"} ${isLandscape && fit === "contain" ? "relative z-[1] drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]" : ""}`}
      />
    </div>
  );
}
