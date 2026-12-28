export type MediaType = "movie" | "tv";
export type TimeWindow = "day" | "week";
export type SortOption =
  | "popularity.desc"
  | "popularity.asc"
  | "vote_average.desc"
  | "vote_average.asc"
  | "primary_release_date.desc"
  | "primary_release_date.asc"
  | "first_air_date.desc"
  | "first_air_date.asc";

export interface Genre {
  id: number;
  name: string;
}

export interface MediaSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  /** Describes non-poster artwork so UI never labels a landscape thumbnail as a portrait poster. */
  artworkType?: "portrait_poster" | "landscape_thumbnail";
  /** Original upload publication date; never treat it as a film's release date. */
  sourcePublishedAt?: string | null;
  /** Marks whether this title has a source-verified, movie-specific synopsis. */
  metadataEnrichmentStatus?: "verified" | "needs_synopsis";
  /** Canonical source for a verified non-TMDB synopsis, when applicable. */
  synopsisSourceUrl?: string;
  /** Primary source confirming the movie release date/year. */
  releaseDateSourceUrl?: string | null;
  /** Primary source confirming a year-only movie release record. */
  releaseYearSourceUrl?: string | null;
  /** Source for a verified full-length movie runtime, never a trailer duration. */
  runtimeSourceUrl?: string | null;
  /** Runtime in minutes when verified from a full-length movie source. */
  runtime?: number | null;
  releaseDate: string | null;
  /** Independently verified year when a full ISO release date is unavailable. */
  releaseYear?: string | null;
  rating: number;
  voteCount: number;
  popularity: number;
  originalLanguage: string;
  originCountry?: string[];
  genreIds: number[];
  adult: boolean;
  /** Optional internal route override (e.g. for custom admin-managed titles). */
  href?: string;
  /** Optional badge label override (e.g. "K-Drama", "Series", "TV Show"). */
  badgeLabel?: string;
  /** Optional flag marking an unreleased / upcoming title. */
  isComingSoon?: boolean;
}

export interface PaginatedResult<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export interface VideoItem {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
  publishedAt: string | null;
}

export interface CreditPerson {
  id: number;
  name: string;
  role: string;
  department: string;
  profilePath: string | null;
  order?: number;
}

export interface WatchProvider {
  id: number;
  name: string;
  logoPath: string | null;
}

export interface WatchProviderGroup {
  region: string;
  link: string | null;
  flatrate: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

export interface CollectionSummary {
  id: number;
  name: string;
  posterPath: string | null;
  backdropPath: string | null;
}

export interface ProductionCompany {
  id: number;
  name: string;
  logoPath: string | null;
}

export interface MovieDetail extends MediaSummary {
  mediaType: "movie";
  tagline: string | null;
  runtime: number | null;
  status: string;
  budget: number;
  revenue: number;
  homepage: string | null;
  imdbId: string | null;
  genres: Genre[];
  productionCompanies: ProductionCompany[];
  productionCountries: string[];
  collection: CollectionSummary | null;
  videos: VideoItem[];
  cast: CreditPerson[];
  crew: CreditPerson[];
  watchProviders: WatchProviderGroup | null;
  recommendations: MediaSummary[];
  similar: MediaSummary[];
}

export interface SeasonSummary {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  posterPath: string | null;
  airDate: string | null;
  episodeCount: number;
  rating: number;
}

export interface EpisodeSummary {
  id: number;
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  stillPath: string | null;
  airDate: string | null;
  runtime: number | null;
  rating: number;
  voteCount: number;
}

export interface SeasonDetail {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  posterPath: string | null;
  airDate: string | null;
  episodes: EpisodeSummary[];
}

export interface TvDetail extends MediaSummary {
  mediaType: "tv";
  tagline: string | null;
  status: string;
  lastAirDate: string | null;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  episodeRunTime: number | null;
  homepage: string | null;
  genres: Genre[];
  networks: ProductionCompany[];
  productionCountries: string[];
  creators: CreditPerson[];
  seasons: SeasonSummary[];
  videos: VideoItem[];
  cast: CreditPerson[];
  crew: CreditPerson[];
  watchProviders: WatchProviderGroup | null;
  recommendations: MediaSummary[];
  similar: MediaSummary[];
}

export interface PersonCredit {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  rating: number;
  role: string;
  department: string;
  popularity: number;
}

export interface PersonDetail {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string;
  profilePath: string | null;
  homepage: string | null;
  knownFor: PersonCredit[];
  movieCredits: PersonCredit[];
  tvCredits: PersonCredit[];
}

export interface CollectionDetail {
  id: number;
  name: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  parts: MediaSummary[];
}

export interface PersonSummary {
  id: number;
  mediaType: "person";
  name: string;
  profilePath: string | null;
  knownForDepartment: string;
  popularity: number;
  knownForTitles: string[];
}

export type SearchResultItem = MediaSummary | PersonSummary;

export interface DiscoverFilters {
  type: MediaType;
  page?: number;
  genre?: string;
  year?: number;
  language?: string;
  uiLanguage?: string;
  minRating?: number;
  sortBy?: SortOption;
  region?: string;
  releaseDateGte?: string;
  releaseDateLte?: string;
  voteCountGte?: number;
  originCountry?: string;
}

export type MediaProviderErrorCode =
  | "UNCONFIGURED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "VALIDATION_ERROR";

export class MediaProviderError extends Error {
  readonly code: MediaProviderErrorCode;
  readonly status: number;

  constructor(code: MediaProviderErrorCode, message: string, status = 500) {
    super(message);
    this.name = "MediaProviderError";
    this.code = code;
    this.status = status;
  }
}

export interface ReleaseAvailabilityInfo {
  hasTheatricalRelease: boolean;
  hasDigitalRelease: boolean;
  hasPhysicalRelease: boolean;
  earliestTheatricalDate: string | null;
  earliestDigitalDate: string | null;
}

export interface MediaProvider {
  readonly name: string;
  isConfigured(): boolean;
  getTrending(type: MediaType | "all", window: TimeWindow, page?: number, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getNowPlayingMovies(page?: number, region?: string, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getUpcomingMovies(page?: number, region?: string, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getTopRated(type: MediaType, page?: number, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getAiringTodayTv(page?: number, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getPopular(type: MediaType, page?: number, language?: string): Promise<PaginatedResult<MediaSummary>>;
  getGenres(type: MediaType, language?: string): Promise<Genre[]>;
  discover(filters: DiscoverFilters): Promise<PaginatedResult<MediaSummary>>;
  searchMulti(query: string, page?: number, language?: string): Promise<PaginatedResult<SearchResultItem>>;
  searchByType(type: "movie" | "tv" | "person", query: string, page?: number, language?: string): Promise<PaginatedResult<SearchResultItem>>;
  getMovieDetail(id: number, region?: string, language?: string): Promise<MovieDetail>;
  getTvDetail(id: number, region?: string, language?: string): Promise<TvDetail>;
  getTvSeasonDetail(tvId: number, seasonNumber: number, language?: string): Promise<SeasonDetail>;
  getPersonDetail(id: number, language?: string): Promise<PersonDetail>;
  getCollectionDetail(id: number, language?: string): Promise<CollectionDetail>;
  getVideos(type: MediaType, id: number): Promise<VideoItem[]>;
  getMovieReleaseAvailability?(
    id: number,
    region?: string,
    todayIso?: string,
  ): Promise<ReleaseAvailabilityInfo>;
}
