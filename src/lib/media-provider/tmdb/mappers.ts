import { getCountryName } from "@/lib/format";
import type { z } from "zod";
import type {
  CollectionDetail,
  CreditPerson,
  MediaSummary,
  MediaType,
  MovieDetail,
  PersonCredit,
  PersonDetail,
  PersonSummary,
  SearchResultItem,
  SeasonDetail,
  TvDetail,
  VideoItem,
  WatchProviderGroup,
} from "../types";
import {
  tmdbMediaSummarySchema,
  tmdbPersonSummarySchema,
  type tmdbCollectionDetailSchema,
  type tmdbMovieDetailSchema,
  type tmdbPersonCreditItemSchema,
  type tmdbPersonDetailSchema,
  type tmdbSeasonDetailSchema,
  type tmdbTvDetailSchema,
  type tmdbVideoSchema,
  type tmdbWatchProvidersSchema,
} from "./schemas";

type RawMediaSummary = z.infer<typeof tmdbMediaSummarySchema>;
type RawPersonSummary = z.infer<typeof tmdbPersonSummarySchema>;
type RawVideo = z.infer<typeof tmdbVideoSchema>;
type RawWatchProviders = z.infer<typeof tmdbWatchProvidersSchema>;
type RawMovieDetail = z.infer<typeof tmdbMovieDetailSchema>;
type RawTvDetail = z.infer<typeof tmdbTvDetailSchema>;
type RawSeasonDetail = z.infer<typeof tmdbSeasonDetailSchema>;
type RawPersonDetail = z.infer<typeof tmdbPersonDetailSchema>;
type RawPersonCredit = z.infer<typeof tmdbPersonCreditItemSchema>;
type RawCollectionDetail = z.infer<typeof tmdbCollectionDetailSchema>;

const KEY_CREW_JOBS = new Set([
  "Director",
  "Screenplay",
  "Writer",
  "Story",
  "Producer",
  "Executive Producer",
  "Original Music Composer",
  "Director of Photography",
  "Editor",
]);

export function mapMediaSummary(raw: RawMediaSummary, fallbackType: MediaType): MediaSummary {
  const mediaType: MediaType =
    raw.media_type === "movie" || raw.media_type === "tv" ? raw.media_type : fallbackType;
  const title = raw.title ?? raw.name ?? raw.original_title ?? raw.original_name ?? "Untitled";
  const originalTitle = raw.original_title ?? raw.original_name ?? title;

  return {
    id: raw.id,
    mediaType,
    title,
    originalTitle,
    overview: raw.overview?.trim() || "",
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    releaseDate: raw.release_date ?? raw.first_air_date ?? null,
    rating: raw.vote_average ?? 0,
    voteCount: raw.vote_count ?? 0,
    popularity: raw.popularity ?? 0,
    originalLanguage: raw.original_language ?? "en",
    originCountry: raw.origin_country ?? [],
    genreIds: raw.genre_ids ?? [],
    adult: raw.adult ?? false,
  };
}

export function mapPersonSummary(raw: RawPersonSummary): PersonSummary {
  const knownForTitles = (raw.known_for ?? [])
    .map((item) => item.title ?? item.name)
    .filter((t): t is string => Boolean(t))
    .slice(0, 3);

  return {
    id: raw.id,
    mediaType: "person",
    name: raw.name,
    profilePath: raw.profile_path ?? null,
    knownForDepartment: raw.known_for_department ?? "Acting",
    popularity: raw.popularity ?? 0,
    knownForTitles,
  };
}

export function mapMultiSearchResults(rawResults: unknown[]): SearchResultItem[] {
  const items: SearchResultItem[] = [];
  for (const entry of rawResults) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as { media_type?: string };
    if (record.media_type === "person") {
      const parsed = tmdbPersonSummarySchema.safeParse(entry);
      if (parsed.success) items.push(mapPersonSummary(parsed.data));
    } else if (record.media_type === "movie" || record.media_type === "tv") {
      const parsed = tmdbMediaSummarySchema.safeParse(entry);
      if (parsed.success) items.push(mapMediaSummary(parsed.data, record.media_type));
    }
  }
  return items;
}

export function mapVideos(rawVideos: RawVideo[]): VideoItem[] {
  const score = (v: VideoItem) => {
    let s = 0;
    if (v.site.toLowerCase() === "youtube") s += 100;
    if (v.official) s += 30;
    if (v.type === "Trailer") s += 40;
    else if (v.type === "Teaser") s += 20;
    else if (v.type === "Clip") s += 10;
    return s;
  };

  return rawVideos
    .filter((v) => v.site.toLowerCase() === "youtube" && Boolean(v.key))
    .map((v) => ({
      id: v.id,
      key: v.key,
      name: v.name,
      site: v.site,
      type: v.type,
      official: v.official ?? false,
      publishedAt: v.published_at ?? null,
    }))
    .sort((a, b) => score(b) - score(a));
}

export function mapWatchProviders(
  raw: RawWatchProviders | undefined,
  region: string,
): WatchProviderGroup | null {
  if (!raw?.results) return null;
  const upperRegion = region.toUpperCase();
  const group = raw.results[upperRegion] ?? raw.results.US;
  if (!group) return null;

  const mapList = (list?: { provider_id: number; provider_name: string; logo_path?: string | null }[]) =>
    (list ?? []).map((p) => ({
      id: p.provider_id,
      name: p.provider_name,
      logoPath: p.logo_path ?? null,
    }));

  const flatrate = mapList(group.flatrate);
  const rent = mapList(group.rent);
  const buy = mapList(group.buy);

  if (flatrate.length === 0 && rent.length === 0 && buy.length === 0) {
    return null;
  }

  return {
    region: raw.results[upperRegion] ? upperRegion : "US",
    link: group.link ?? null,
    flatrate,
    rent,
    buy,
  };
}

function mapCast(
  cast: { id: number; name: string; character?: string | null; known_for_department?: string | null; profile_path?: string | null; order?: number }[],
): CreditPerson[] {
  return cast.slice(0, 24).map((person) => ({
    id: person.id,
    name: person.name,
    role: person.character?.trim() || "Cast",
    department: person.known_for_department ?? "Acting",
    profilePath: person.profile_path ?? null,
    order: person.order,
  }));
}

function mapCrew(
  crew: { id: number; name: string; job?: string | null; department?: string | null; profile_path?: string | null }[],
): CreditPerson[] {
  const seen = new Set<string>();
  const result: CreditPerson[] = [];

  for (const person of crew) {
    const job = person.job ?? "Crew";
    if (!KEY_CREW_JOBS.has(job)) continue;
    const dedupeKey = `${person.id}:${job}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
      id: person.id,
      name: person.name,
      role: job,
      department: person.department ?? "Production",
      profilePath: person.profile_path ?? null,
    });
  }

  return result.slice(0, 12);
}

export function mapMovieDetail(raw: RawMovieDetail, region: string): MovieDetail {
  return {
    id: raw.id,
    mediaType: "movie",
    title: raw.title || raw.original_title || "Untitled",
    originalTitle: raw.original_title ?? (raw.title || "Untitled"),
    tagline: raw.tagline?.trim() || null,
    overview: raw.overview?.trim() || "",
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    releaseDate: raw.release_date ?? null,
    runtime: raw.runtime ?? null,
    status: raw.status ?? "Unknown",
    budget: raw.budget ?? 0,
    revenue: raw.revenue ?? 0,
    homepage: raw.homepage ?? null,
    imdbId: raw.imdb_id ?? null,
    rating: raw.vote_average ?? 0,
    voteCount: raw.vote_count ?? 0,
    popularity: raw.popularity ?? 0,
    originalLanguage: raw.original_language ?? "en",
    genreIds: raw.genres.map((g) => g.id),
    genres: raw.genres,
    adult: raw.adult ?? false,
    productionCompanies: raw.production_companies.slice(0, 6).map((c) => ({
      id: c.id,
      name: c.name,
      logoPath: c.logo_path ?? null,
    })),
    productionCountries: raw.production_countries
      .map((c) => c.name || getCountryName(c.iso_3166_1))
      .filter(Boolean),
    collection: raw.belongs_to_collection
      ? {
          id: raw.belongs_to_collection.id,
          name: raw.belongs_to_collection.name,
          posterPath: raw.belongs_to_collection.poster_path ?? null,
          backdropPath: raw.belongs_to_collection.backdrop_path ?? null,
        }
      : null,
    videos: mapVideos(raw.videos?.results ?? []),
    cast: mapCast(raw.credits?.cast ?? []),
    crew: mapCrew(raw.credits?.crew ?? []),
    watchProviders: mapWatchProviders(raw["watch/providers"], region),
    recommendations: (raw.recommendations?.results ?? [])
      .slice(0, 12)
      .map((item) => mapMediaSummary(item, "movie")),
    similar: (raw.similar?.results ?? [])
      .slice(0, 12)
      .map((item) => mapMediaSummary(item, "movie")),
  };
}

export function mapTvDetail(raw: RawTvDetail, region: string): TvDetail {
  return {
    id: raw.id,
    mediaType: "tv",
    title: raw.name || raw.original_name || "Untitled",
    originalTitle: raw.original_name ?? (raw.name || "Untitled"),
    tagline: raw.tagline?.trim() || null,
    overview: raw.overview?.trim() || "",
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    releaseDate: raw.first_air_date ?? null,
    lastAirDate: raw.last_air_date ?? null,
    numberOfSeasons: raw.number_of_seasons,
    numberOfEpisodes: raw.number_of_episodes,
    episodeRunTime: raw.episode_run_time?.[0] ?? null,
    status: raw.status ?? "Unknown",
    homepage: raw.homepage ?? null,
    rating: raw.vote_average ?? 0,
    voteCount: raw.vote_count ?? 0,
    popularity: raw.popularity ?? 0,
    originalLanguage: raw.original_language ?? "en",
    genreIds: raw.genres.map((g) => g.id),
    genres: raw.genres,
    adult: raw.adult ?? false,
    networks: raw.networks.slice(0, 4).map((n) => ({
      id: n.id,
      name: n.name,
      logoPath: n.logo_path ?? null,
    })),
    productionCountries:
      raw.production_countries.length > 0
        ? raw.production_countries.map((c) => c.name || getCountryName(c.iso_3166_1)).filter(Boolean)
        : raw.origin_country.map((code) => getCountryName(code)).filter(Boolean),
    creators: raw.created_by.map((c) => ({
      id: c.id,
      name: c.name,
      role: "Creator",
      department: "Writing",
      profilePath: c.profile_path ?? null,
    })),
    seasons: raw.seasons.map((s) => ({
      id: s.id,
      seasonNumber: s.season_number,
      name: s.name || `Season ${s.season_number}`,
      overview: s.overview?.trim() || "",
      posterPath: s.poster_path ?? null,
      airDate: s.air_date ?? null,
      episodeCount: s.episode_count,
      rating: s.vote_average ?? 0,
    })),
    videos: mapVideos(raw.videos?.results ?? []),
    cast: mapCast(raw.credits?.cast ?? []),
    crew: mapCrew(raw.credits?.crew ?? []),
    watchProviders: mapWatchProviders(raw["watch/providers"], region),
    recommendations: (raw.recommendations?.results ?? [])
      .slice(0, 12)
      .map((item) => mapMediaSummary(item, "tv")),
    similar: (raw.similar?.results ?? [])
      .slice(0, 12)
      .map((item) => mapMediaSummary(item, "tv")),
  };
}

export function mapSeasonDetail(raw: RawSeasonDetail): SeasonDetail {
  return {
    id: raw.id,
    seasonNumber: raw.season_number,
    name: raw.name || `Season ${raw.season_number}`,
    overview: raw.overview?.trim() || "",
    posterPath: raw.poster_path ?? null,
    airDate: raw.air_date ?? null,
    episodes: raw.episodes.map((ep) => ({
      id: ep.id,
      episodeNumber: ep.episode_number,
      seasonNumber: ep.season_number,
      name: ep.name || `Episode ${ep.episode_number}`,
      overview: ep.overview?.trim() || "",
      stillPath: ep.still_path ?? null,
      airDate: ep.air_date ?? null,
      runtime: ep.runtime ?? null,
      rating: ep.vote_average ?? 0,
      voteCount: ep.vote_count ?? 0,
    })),
  };
}

function mapPersonCredits(items: RawPersonCredit[], fallbackDepartment: string): PersonCredit[] {
  const seen = new Set<string>();
  const credits: PersonCredit[] = [];

  for (const item of items) {
    if (item.media_type !== "movie" && item.media_type !== "tv") continue;
    const key = `${item.media_type}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    credits.push({
      id: item.id,
      mediaType: item.media_type,
      title: item.title ?? item.name ?? "Untitled",
      posterPath: item.poster_path ?? null,
      releaseDate: item.release_date ?? item.first_air_date ?? null,
      rating: item.vote_average ?? 0,
      role: item.character?.trim() || item.job?.trim() || fallbackDepartment,
      department: item.department ?? fallbackDepartment,
      popularity: item.popularity ?? 0,
    });
  }

  return credits;
}

export function mapPersonDetail(raw: RawPersonDetail): PersonDetail {
  const castCredits = mapPersonCredits(raw.combined_credits?.cast ?? [], "Acting");
  const crewCredits = mapPersonCredits(raw.combined_credits?.crew ?? [], "Crew");
  const combined = [...castCredits];
  const existingKeys = new Set(combined.map((c) => `${c.mediaType}:${c.id}`));
  for (const c of crewCredits) {
    const key = `${c.mediaType}:${c.id}`;
    if (!existingKeys.has(key)) combined.push(c);
  }

  const knownFor = [...combined].sort((a, b) => b.popularity - a.popularity).slice(0, 8);
  const sortByDateDesc = (a: PersonCredit, b: PersonCredit) =>
    (b.releaseDate ?? "0000").localeCompare(a.releaseDate ?? "0000");

  return {
    id: raw.id,
    name: raw.name,
    biography: raw.biography?.trim() || "",
    birthday: raw.birthday ?? null,
    deathday: raw.deathday ?? null,
    placeOfBirth: raw.place_of_birth ?? null,
    knownForDepartment: raw.known_for_department ?? "Acting",
    profilePath: raw.profile_path ?? null,
    homepage: raw.homepage ?? null,
    knownFor,
    movieCredits: combined.filter((c) => c.mediaType === "movie").sort(sortByDateDesc),
    tvCredits: combined.filter((c) => c.mediaType === "tv").sort(sortByDateDesc),
  };
}

export function mapCollectionDetail(raw: RawCollectionDetail): CollectionDetail {
  const parts = raw.parts
    .map((p) => mapMediaSummary(p, "movie"))
    .sort((a, b) => (a.releaseDate ?? "9999").localeCompare(b.releaseDate ?? "9999"));

  return {
    id: raw.id,
    name: raw.name || "Collection",
    overview: raw.overview?.trim() || "",
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    parts,
  };
}
