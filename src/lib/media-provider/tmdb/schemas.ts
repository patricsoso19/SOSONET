import { z } from "zod";

export const tmdbGenreSchema = z.object({
  id: z.number(),
  name: z
    .string()
    .nullable()
    .optional()
    .transform((v) => v?.trim() ?? ""),
});

export const tmdbGenresResponseSchema = z.object({
  genres: z.array(tmdbGenreSchema).default([]),
});

export const tmdbMediaSummarySchema = z.object({
  id: z.number(),
  media_type: z.enum(["movie", "tv", "person"]).optional(),
  title: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  original_title: z.string().nullable().optional(),
  original_name: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  first_air_date: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  vote_count: z.number().nullable().optional(),
  popularity: z.number().nullable().optional(),
  original_language: z.string().nullable().optional(),
  origin_country: z.array(z.string()).optional(),
  genre_ids: z.array(z.number()).optional(),
  adult: z.boolean().optional(),
});

export const tmdbPersonSummarySchema = z.object({
  id: z.number(),
  media_type: z.literal("person").optional(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Unknown"),
  profile_path: z.string().nullable().optional(),
  known_for_department: z.string().nullable().optional(),
  popularity: z.number().nullable().optional(),
  known_for: z.array(tmdbMediaSummarySchema).optional(),
});

export const tmdbVideoSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Video"),
  site: z.string().nullable().optional().transform((v) => v?.trim() || ""),
  type: z.string().nullable().optional().transform((v) => v?.trim() || "Video"),
  official: z.boolean().optional(),
  published_at: z.string().nullable().optional(),
});

export const tmdbVideosResponseSchema = z.object({
  results: z.array(tmdbVideoSchema).default([]),
});

export const tmdbCastSchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Unknown"),
  character: z.string().nullable().optional(),
  known_for_department: z.string().nullable().optional(),
  profile_path: z.string().nullable().optional(),
  order: z.number().optional(),
});

export const tmdbCrewSchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Unknown"),
  job: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  profile_path: z.string().nullable().optional(),
});

export const tmdbWatchProviderEntrySchema = z.object({
  provider_id: z.number(),
  provider_name: z.string().nullable().optional().transform((v) => v?.trim() || "Provider"),
  logo_path: z.string().nullable().optional(),
});

export const tmdbWatchProvidersRegionSchema = z.object({
  link: z.string().nullable().optional(),
  flatrate: z.array(tmdbWatchProviderEntrySchema).optional(),
  rent: z.array(tmdbWatchProviderEntrySchema).optional(),
  buy: z.array(tmdbWatchProviderEntrySchema).optional(),
});

export const tmdbWatchProvidersSchema = z.object({
  results: z.record(z.string(), tmdbWatchProvidersRegionSchema).default({}),
});

export const tmdbProductionCompanySchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Unknown"),
  logo_path: z.string().nullable().optional(),
});

export const tmdbProductionCountrySchema = z.object({
  iso_3166_1: z.string(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
});

export function createPaginatedSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    page: z.number().default(1),
    total_pages: z.number().default(1),
    total_results: z.number().default(0),
    results: z.array(itemSchema).default([]),
  });
}

export const tmdbMediaListSchema = createPaginatedSchema(tmdbMediaSummarySchema);
export const tmdbPersonListSchema = createPaginatedSchema(tmdbPersonSummarySchema);
export const tmdbMultiSearchSchema = createPaginatedSchema(z.unknown());

export const tmdbMovieDetailSchema = z.object({
  id: z.number(),
  title: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  original_title: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  runtime: z.number().nullable().optional(),
  status: z.string().nullable().optional(),
  budget: z.number().nullable().optional(),
  revenue: z.number().nullable().optional(),
  homepage: z.string().nullable().optional(),
  imdb_id: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  vote_count: z.number().nullable().optional(),
  popularity: z.number().nullable().optional(),
  original_language: z.string().nullable().optional(),
  adult: z.boolean().optional(),
  genres: z.array(tmdbGenreSchema).default([]),
  production_companies: z.array(tmdbProductionCompanySchema).default([]),
  production_countries: z.array(tmdbProductionCountrySchema).default([]),
  belongs_to_collection: z
    .object({
      id: z.number(),
      name: z.string().nullable().optional().transform((v) => v?.trim() || "Collection"),
      poster_path: z.string().nullable().optional(),
      backdrop_path: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  videos: tmdbVideosResponseSchema.optional(),
  credits: z
    .object({
      cast: z.array(tmdbCastSchema).default([]),
      crew: z.array(tmdbCrewSchema).default([]),
    })
    .optional(),
  "watch/providers": tmdbWatchProvidersSchema.optional(),
  recommendations: tmdbMediaListSchema.optional(),
  similar: tmdbMediaListSchema.optional(),
});

export const tmdbSeasonSummarySchema = z.object({
  id: z.number(),
  season_number: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  air_date: z.string().nullable().optional(),
  episode_count: z.number().default(0),
  vote_average: z.number().nullable().optional(),
});

export const tmdbTvDetailSchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  original_name: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  first_air_date: z.string().nullable().optional(),
  last_air_date: z.string().nullable().optional(),
  number_of_seasons: z.number().default(0),
  number_of_episodes: z.number().default(0),
  episode_run_time: z.array(z.number()).optional(),
  status: z.string().nullable().optional(),
  homepage: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  vote_count: z.number().nullable().optional(),
  popularity: z.number().nullable().optional(),
  original_language: z.string().nullable().optional(),
  adult: z.boolean().optional(),
  genres: z.array(tmdbGenreSchema).default([]),
  networks: z.array(tmdbProductionCompanySchema).default([]),
  production_countries: z.array(tmdbProductionCountrySchema).default([]),
  origin_country: z.array(z.string()).default([]),
  created_by: z
    .array(
      z.object({
        id: z.number(),
        name: z.string().nullable().optional().transform((v) => v?.trim() || "Creator"),
        profile_path: z.string().nullable().optional(),
      }),
    )
    .default([]),
  seasons: z.array(tmdbSeasonSummarySchema).default([]),
  videos: tmdbVideosResponseSchema.optional(),
  credits: z
    .object({
      cast: z.array(tmdbCastSchema).default([]),
      crew: z.array(tmdbCrewSchema).default([]),
    })
    .optional(),
  "watch/providers": tmdbWatchProvidersSchema.optional(),
  recommendations: tmdbMediaListSchema.optional(),
  similar: tmdbMediaListSchema.optional(),
});

export const tmdbEpisodeSchema = z.object({
  id: z.number(),
  episode_number: z.number(),
  season_number: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  overview: z.string().nullable().optional(),
  still_path: z.string().nullable().optional(),
  air_date: z.string().nullable().optional(),
  runtime: z.number().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  vote_count: z.number().nullable().optional(),
});

export const tmdbSeasonDetailSchema = z.object({
  id: z.number(),
  season_number: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  air_date: z.string().nullable().optional(),
  episodes: z.array(tmdbEpisodeSchema).default([]),
});

export const tmdbPersonCreditItemSchema = z.object({
  id: z.number(),
  media_type: z.enum(["movie", "tv"]).optional(),
  title: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  first_air_date: z.string().nullable().optional(),
  vote_average: z.number().nullable().optional(),
  popularity: z.number().nullable().optional(),
  character: z.string().nullable().optional(),
  job: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
});

export const tmdbPersonDetailSchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() || "Unknown"),
  biography: z.string().nullable().optional(),
  birthday: z.string().nullable().optional(),
  deathday: z.string().nullable().optional(),
  place_of_birth: z.string().nullable().optional(),
  known_for_department: z.string().nullable().optional(),
  profile_path: z.string().nullable().optional(),
  homepage: z.string().nullable().optional(),
  combined_credits: z
    .object({
      cast: z.array(tmdbPersonCreditItemSchema).default([]),
      crew: z.array(tmdbPersonCreditItemSchema).default([]),
    })
    .optional(),
});

export const tmdbCollectionDetailSchema = z.object({
  id: z.number(),
  name: z.string().nullable().optional().transform((v) => v?.trim() ?? ""),
  overview: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  parts: z.array(tmdbMediaSummarySchema).default([]),
});

export const tmdbReleaseDatesResponseSchema = z.object({
  id: z.number(),
  results: z
    .array(
      z.object({
        iso_3166_1: z.string(),
        release_dates: z
          .array(
            z.object({
              release_date: z.string().nullable().optional(),
              type: z.number(),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});
