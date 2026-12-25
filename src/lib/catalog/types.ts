import { z } from "zod";
import type { MediaSummary } from "@/lib/media-provider/types";

export const catalogCategorySchema = z.enum(["movie", "tv", "k-drama"]);
export type CatalogCategory = z.infer<typeof catalogCategorySchema>;

export const availabilityStatusSchema = z.enum(["published", "coming_soon", "draft"]);
export type AvailabilityStatus = z.infer<typeof availabilityStatusSchema>;

export const catalogCastMemberSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(120).default("Cast"),
});
export type CatalogCastMember = z.infer<typeof catalogCastMemberSchema>;

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/")) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http(s) URL or relative path." },
  );

export const managedTitleInputSchema = z.object({
  tmdbId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1, "Title is required.").max(200),
  releaseYear: z.coerce.number().int().min(1900).max(2035),
  releaseDate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Release date must use YYYY-MM-DD format.",
    }),
  mediaType: z.enum(["movie", "tv"]),
  category: catalogCategorySchema,
  genres: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  genreIds: z.array(z.number().int().positive()).max(12).default([]),
  posterUrl: optionalHttpUrl,
  backdropUrl: optionalHttpUrl,
  overview: z.string().trim().max(4000).default(""),
  trailerUrl: optionalHttpUrl,
  cast: z.array(catalogCastMemberSchema).max(40).default([]),
  productionCountry: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  watchNowUrl: optionalHttpUrl,
  downloadUrl: optionalHttpUrl,
  availabilityStatus: availabilityStatusSchema.default("published"),
  featured: z.boolean().default(false),
  rating: z.coerce.number().min(0).max(10).default(0),
});

export type ManagedTitleInput = z.infer<typeof managedTitleInputSchema>;

export const managedTitleSchema = managedTitleInputSchema.extend({
  id: z.string().min(1).max(80),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ManagedTitle = z.infer<typeof managedTitleSchema>;

export const catalogFileSchema = z.object({
  version: z.literal(1),
  titles: z.array(managedTitleSchema).default([]),
});

export type CatalogFile = z.infer<typeof catalogFileSchema>;

export function getManagedTitleHref(entry: Pick<ManagedTitle, "id" | "mediaType" | "tmdbId">): string {
  if (entry.tmdbId) {
    return `/${entry.mediaType}/${entry.tmdbId}`;
  }
  return `/${entry.mediaType}/custom-${entry.id}`;
}

export function managedTitleToSummary(entry: ManagedTitle): MediaSummary {
  const numericId =
    entry.tmdbId ??
    Math.abs(
      Array.from(entry.id).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7),
    );
  const releaseDate = entry.releaseDate ?? `${entry.releaseYear}-01-01`;

  return {
    id: numericId,
    mediaType: entry.mediaType,
    title: entry.title,
    originalTitle: entry.title,
    overview: entry.overview,
    posterPath: entry.posterUrl,
    backdropPath: entry.backdropUrl,
    releaseDate,
    rating: entry.rating,
    voteCount: 0,
    popularity: entry.featured ? 9999 : 500,
    originalLanguage: entry.category === "k-drama" ? "ko" : "en",
    genreIds: entry.genreIds,
    adult: false,
    href: getManagedTitleHref(entry),
    badgeLabel: entry.category === "k-drama" ? "K-Drama" : undefined,
  };
}
