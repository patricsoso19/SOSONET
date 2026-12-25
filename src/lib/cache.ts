export const CACHE_TTL = {
  /** Genres and static metadata catalogs: 24 hours */
  CATALOG: 86_400,
  /** Watch providers by region: 12 hours */
  PROVIDERS: 43_200,
  /** Individual movie, TV, season, person, collection details: 6 hours */
  DETAIL: 21_600,
  /** Now playing, airing today, upcoming, discover: 1 hour */
  LISTING: 3_600,
  /** Trending (day/week): 30 minutes */
  TRENDING: 1_800,
  /** Interactive search proxy: 5 minutes */
  SEARCH: 300,
} as const;
