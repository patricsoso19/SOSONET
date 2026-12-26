import "server-only";
import { CACHE_TTL } from "@/lib/cache";
import { getPublicConfig, isTmdbConfigured } from "@/lib/env";
import type {
  CollectionDetail,
  DiscoverFilters,
  Genre,
  MediaProvider,
  MediaSummary,
  MediaType,
  MovieDetail,
  PaginatedResult,
  PersonDetail,
  ReleaseAvailabilityInfo,
  SearchResultItem,
  SeasonDetail,
  TimeWindow,
  TvDetail,
  VideoItem,
} from "../types";
import { tmdbFetch } from "./client";
import {
  mapCollectionDetail,
  mapMediaSummary,
  mapMovieDetail,
  mapMultiSearchResults,
  mapPersonDetail,
  mapPersonSummary,
  mapSeasonDetail,
  mapTvDetail,
  mapVideos,
} from "./mappers";
import {
  tmdbCollectionDetailSchema,
  tmdbGenresResponseSchema,
  tmdbMediaListSchema,
  tmdbMovieDetailSchema,
  tmdbMultiSearchSchema,
  tmdbPersonDetailSchema,
  tmdbPersonListSchema,
  tmdbReleaseDatesResponseSchema,
  tmdbSeasonDetailSchema,
  tmdbTvDetailSchema,
  tmdbVideosResponseSchema,
} from "./schemas";

function mapPaginated<T>(
  raw: { page: number; total_pages: number; total_results: number },
  results: T[],
): PaginatedResult<T> {
  return {
    page: raw.page,
    totalPages: Math.min(raw.total_pages, 500),
    totalResults: raw.total_results,
    results,
  };
}

function isNonEnglish(language?: string): boolean {
  return Boolean(language && !language.toLowerCase().startsWith("en"));
}

function mergeGenresFallback(localized: Genre[], fallback: Genre[]): Genre[] {
  const byId = new Map(fallback.map((g) => [g.id, g.name]));
  return localized
    .map((g) => ({
      id: g.id,
      name: g.name?.trim() || byId.get(g.id)?.trim() || "",
    }))
    .filter((g) => g.name.length > 0);
}

function mergeSummaryFallback(localized: MediaSummary[], fallback: MediaSummary[]): MediaSummary[] {
  const byId = new Map(fallback.map((item) => [`${item.mediaType}:${item.id}`, item]));
  return localized.map((item) => {
    const fb = byId.get(`${item.mediaType}:${item.id}`);
    if (!fb) return item;
    return {
      ...item,
      title: item.title?.trim() || fb.title,
      overview: item.overview?.trim() || fb.overview,
    };
  });
}

function mergeSearchFallback(
  localized: SearchResultItem[],
  fallback: SearchResultItem[],
): SearchResultItem[] {
  const byKey = new Map(fallback.map((item) => [`${item.mediaType}:${item.id}`, item]));
  return localized.map((item) => {
    if (item.mediaType === "person") return item;
    const fb = byKey.get(`${item.mediaType}:${item.id}`);
    if (!fb || fb.mediaType === "person") return item;
    return {
      ...item,
      title: item.title?.trim() || fb.title,
      overview: item.overview?.trim() || fb.overview,
    };
  });
}

export class TmdbMediaProvider implements MediaProvider {
  readonly name = "tmdb";

  isConfigured(): boolean {
    return isTmdbConfigured();
  }

  async getTrending(
    type: MediaType | "all",
    window: TimeWindow,
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/trending/${type}/${window}`, {
        params: { page, language },
        revalidate: CACHE_TTL.TRENDING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/trending/${type}/${window}`, {
            params: { page, language: "en-US" },
            revalidate: CACHE_TTL.TRENDING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const fallback: MediaType = type === "tv" ? "tv" : "movie";
    const items = data.results
      .filter((item) => item.media_type !== "person")
      .map((item) => mapMediaSummary(item, fallback));
    const fbItems = fbData
      ? fbData.results
          .filter((item) => item.media_type !== "person")
          .map((item) => mapMediaSummary(item, fallback))
      : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getNowPlayingMovies(
    page = 1,
    region?: string,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const [data, fbData] = await Promise.all([
      tmdbFetch("/movie/now_playing", {
        params: { page, region: targetRegion, language },
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch("/movie/now_playing", {
            params: { page, region: targetRegion, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, "movie"));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, "movie")) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getUpcomingMovies(
    page = 1,
    region?: string,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const [data, fbData] = await Promise.all([
      tmdbFetch("/movie/upcoming", {
        params: { page, region: targetRegion, language },
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch("/movie/upcoming", {
            params: { page, region: targetRegion, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, "movie"));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, "movie")) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getTopRated(
    type: MediaType,
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/${type}/top_rated`, {
        params: { page, language },
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/${type}/top_rated`, {
            params: { page, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, type));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, type)) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getAiringTodayTv(
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const [data, fbData] = await Promise.all([
      tmdbFetch("/tv/airing_today", {
        params: { page, language },
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch("/tv/airing_today", {
            params: { page, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, "tv"));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, "tv")) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getPopular(
    type: MediaType,
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<MediaSummary>> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/${type}/popular`, {
        params: { page, language },
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/${type}/popular`, {
            params: { page, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, type));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, type)) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getGenres(type: MediaType, language?: string): Promise<Genre[]> {
    const needsFallback = isNonEnglish(language);
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/genre/${type}/list`, {
        params: { language },
        revalidate: CACHE_TTL.CATALOG,
        schema: tmdbGenresResponseSchema,
      }),
      needsFallback
        ? tmdbFetch(`/genre/${type}/list`, {
            params: { language: "en-US" },
            revalidate: CACHE_TTL.CATALOG,
            schema: tmdbGenresResponseSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    if (fbData) {
      return mergeGenresFallback(data.genres, fbData.genres);
    }
    return data.genres
      .map((g) => ({ id: g.id, name: g.name?.trim() ?? "" }))
      .filter((g) => g.name.length > 0);
  }

  async discover(filters: DiscoverFilters): Promise<PaginatedResult<MediaSummary>> {
    const params: Record<string, string | number | boolean | undefined> = {
      page: filters.page ?? 1,
      sort_by: filters.sortBy ?? "popularity.desc",
      include_adult: false,
      with_genres: filters.genre,
      with_original_language: filters.language,
      "vote_average.gte": filters.minRating,
      region: filters.region,
      language: filters.uiLanguage,
    };

    if (filters.sortBy?.startsWith("vote_average")) {
      params["vote_count.gte"] = filters.voteCountGte ?? 100;
    } else if (filters.voteCountGte !== undefined) {
      params["vote_count.gte"] = filters.voteCountGte;
    }

    if (filters.originCountry) {
      params.with_origin_country = filters.originCountry;
    }

    if (filters.releaseDateGte) {
      if (filters.type === "movie") {
        params["primary_release_date.gte"] = filters.releaseDateGte;
      } else {
        params["first_air_date.gte"] = filters.releaseDateGte;
      }
    }

    if (filters.releaseDateLte) {
      if (filters.type === "movie") {
        params["primary_release_date.lte"] = filters.releaseDateLte;
      } else {
        params["first_air_date.lte"] = filters.releaseDateLte;
      }
    }

    if (filters.year) {
      if (filters.type === "movie") {
        params.primary_release_year = filters.year;
      } else {
        params.first_air_date_year = filters.year;
      }
    }

    const [data, fbData] = await Promise.all([
      tmdbFetch(`/discover/${filters.type}`, {
        params,
        revalidate: CACHE_TTL.LISTING,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(filters.uiLanguage)
        ? tmdbFetch(`/discover/${filters.type}`, {
            params: { ...params, language: "en-US" },
            revalidate: CACHE_TTL.LISTING,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    const items = data.results.map((item) => mapMediaSummary(item, filters.type));
    const fbItems = fbData
      ? fbData.results.map((item) => mapMediaSummary(item, filters.type))
      : null;

    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async searchMulti(
    query: string,
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<SearchResultItem>> {
    const [data, fbData] = await Promise.all([
      tmdbFetch("/search/multi", {
        params: { query, page, include_adult: false, language },
        revalidate: CACHE_TTL.SEARCH,
        schema: tmdbMultiSearchSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch("/search/multi", {
            params: { query, page, include_adult: false, language: "en-US" },
            revalidate: CACHE_TTL.SEARCH,
            schema: tmdbMultiSearchSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = mapMultiSearchResults(data.results);
    const fbItems = fbData ? mapMultiSearchResults(fbData.results) : null;
    return mapPaginated(data, fbItems ? mergeSearchFallback(items, fbItems) : items);
  }

  async searchByType(
    type: "movie" | "tv" | "person",
    query: string,
    page = 1,
    language?: string,
  ): Promise<PaginatedResult<SearchResultItem>> {
    if (type === "person") {
      const data = await tmdbFetch("/search/person", {
        params: { query, page, include_adult: false, language },
        revalidate: CACHE_TTL.SEARCH,
        schema: tmdbPersonListSchema,
      });
      return mapPaginated(data, data.results.map(mapPersonSummary));
    }

    const [data, fbData] = await Promise.all([
      tmdbFetch(`/search/${type}`, {
        params: { query, page, include_adult: false, language },
        revalidate: CACHE_TTL.SEARCH,
        schema: tmdbMediaListSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/search/${type}`, {
            params: { query, page, include_adult: false, language: "en-US" },
            revalidate: CACHE_TTL.SEARCH,
            schema: tmdbMediaListSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const items = data.results.map((item) => mapMediaSummary(item, type));
    const fbItems = fbData ? fbData.results.map((item) => mapMediaSummary(item, type)) : null;
    return mapPaginated(data, fbItems ? mergeSummaryFallback(items, fbItems) : items);
  }

  async getMovieDetail(id: number, region?: string, language?: string): Promise<MovieDetail> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/movie/${id}`, {
        params: {
          language,
          append_to_response: "videos,credits,watch/providers,recommendations,similar",
        },
        revalidate: CACHE_TTL.DETAIL,
        schema: tmdbMovieDetailSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/movie/${id}`, {
            params: {
              language: "en-US",
              append_to_response: "videos,credits,watch/providers,recommendations,similar",
            },
            revalidate: CACHE_TTL.DETAIL,
            schema: tmdbMovieDetailSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const detail = mapMovieDetail(data, targetRegion);
    if (!fbData) {
      return { ...detail, genres: detail.genres.filter((g) => g.name.trim().length > 0) };
    }
    const fb = mapMovieDetail(fbData, targetRegion);
    return {
      ...detail,
      title: detail.title?.trim() || fb.title,
      tagline: detail.tagline?.trim() || fb.tagline,
      overview: detail.overview?.trim() || fb.overview,
      genres: mergeGenresFallback(detail.genres, fb.genres),
      videos: detail.videos.length > 0 ? detail.videos : fb.videos,
      recommendations: mergeSummaryFallback(detail.recommendations, fb.recommendations),
      similar: mergeSummaryFallback(detail.similar, fb.similar),
    };
  }

  async getTvDetail(id: number, region?: string, language?: string): Promise<TvDetail> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/tv/${id}`, {
        params: {
          language,
          append_to_response: "videos,credits,watch/providers,recommendations,similar",
        },
        revalidate: CACHE_TTL.DETAIL,
        schema: tmdbTvDetailSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/tv/${id}`, {
            params: {
              language: "en-US",
              append_to_response: "videos,credits,watch/providers,recommendations,similar",
            },
            revalidate: CACHE_TTL.DETAIL,
            schema: tmdbTvDetailSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const detail = mapTvDetail(data, targetRegion);
    if (!fbData) {
      return { ...detail, genres: detail.genres.filter((g) => g.name.trim().length > 0) };
    }
    const fb = mapTvDetail(fbData, targetRegion);
    const fbSeasons = new Map(fb.seasons.map((s) => [s.seasonNumber, s]));
    return {
      ...detail,
      title: detail.title?.trim() || fb.title,
      tagline: detail.tagline?.trim() || fb.tagline,
      overview: detail.overview?.trim() || fb.overview,
      genres: mergeGenresFallback(detail.genres, fb.genres),
      videos: detail.videos.length > 0 ? detail.videos : fb.videos,
      seasons: detail.seasons.map((season) => {
        const fs = fbSeasons.get(season.seasonNumber);
        if (!fs) return season;
        return {
          ...season,
          name: season.name?.trim() || fs.name,
          overview: season.overview?.trim() || fs.overview,
        };
      }),
      recommendations: mergeSummaryFallback(detail.recommendations, fb.recommendations),
      similar: mergeSummaryFallback(detail.similar, fb.similar),
    };
  }

  async getTvSeasonDetail(
    tvId: number,
    seasonNumber: number,
    language?: string,
  ): Promise<SeasonDetail> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`, {
        params: { language },
        revalidate: CACHE_TTL.DETAIL,
        schema: tmdbSeasonDetailSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`, {
            params: { language: "en-US" },
            revalidate: CACHE_TTL.DETAIL,
            schema: tmdbSeasonDetailSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const detail = mapSeasonDetail(data);
    if (!fbData) return detail;
    const fb = mapSeasonDetail(fbData);
    const fbEps = new Map(fb.episodes.map((ep) => [ep.episodeNumber, ep]));
    return {
      ...detail,
      name: detail.name?.trim() || fb.name,
      overview: detail.overview?.trim() || fb.overview,
      episodes: detail.episodes.map((ep) => {
        const fe = fbEps.get(ep.episodeNumber);
        if (!fe) return ep;
        return {
          ...ep,
          name: ep.name?.trim() || fe.name,
          overview: ep.overview?.trim() || fe.overview,
        };
      }),
    };
  }

  async getPersonDetail(id: number, language?: string): Promise<PersonDetail> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/person/${id}`, {
        params: { language, append_to_response: "combined_credits" },
        revalidate: CACHE_TTL.DETAIL,
        schema: tmdbPersonDetailSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/person/${id}`, {
            params: { language: "en-US", append_to_response: "combined_credits" },
            revalidate: CACHE_TTL.DETAIL,
            schema: tmdbPersonDetailSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const detail = mapPersonDetail(data);
    if (!fbData) return detail;
    const fb = mapPersonDetail(fbData);
    return {
      ...detail,
      biography: detail.biography?.trim() || fb.biography,
    };
  }

  async getCollectionDetail(id: number, language?: string): Promise<CollectionDetail> {
    const [data, fbData] = await Promise.all([
      tmdbFetch(`/collection/${id}`, {
        params: { language },
        revalidate: CACHE_TTL.DETAIL,
        schema: tmdbCollectionDetailSchema,
      }),
      isNonEnglish(language)
        ? tmdbFetch(`/collection/${id}`, {
            params: { language: "en-US" },
            revalidate: CACHE_TTL.DETAIL,
            schema: tmdbCollectionDetailSchema,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);
    const detail = mapCollectionDetail(data);
    if (!fbData) return detail;
    const fb = mapCollectionDetail(fbData);
    return {
      ...detail,
      name: detail.name?.trim() || fb.name,
      overview: detail.overview?.trim() || fb.overview,
      parts: mergeSummaryFallback(detail.parts, fb.parts),
    };
  }

  async getVideos(type: MediaType, id: number): Promise<VideoItem[]> {
    const data = await tmdbFetch(`/${type}/${id}/videos`, {
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbVideosResponseSchema,
    });
    return mapVideos(data.results);
  }

  async getMovieReleaseAvailability(
    id: number,
    region?: string,
    todayIso = new Date().toISOString().slice(0, 10),
  ): Promise<ReleaseAvailabilityInfo> {
    const targetRegion = (region ?? getPublicConfig().defaultRegion).toUpperCase();
    const data = await tmdbFetch(`/movie/${id}/release_dates`, {
      revalidate: CACHE_TTL.PROVIDERS,
      schema: tmdbReleaseDatesResponseSchema,
    });

    const preferredRegions = [targetRegion, "US"];
    const regionEntry =
      preferredRegions
        .map((code) => data.results.find((r) => r.iso_3166_1.toUpperCase() === code))
        .find(Boolean) ?? data.results[0];

    const dates = regionEntry?.release_dates ?? [];
    let hasTheatricalRelease = false;
    let hasDigitalRelease = false;
    let hasPhysicalRelease = false;
    let earliestTheatricalDate: string | null = null;
    let earliestDigitalDate: string | null = null;

    for (const entry of dates) {
      const iso = entry.release_date?.slice(0, 10) ?? null;
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;

      // TMDB release types: 2 = Theatrical (limited), 3 = Theatrical, 4 = Digital, 5 = Physical
      if (entry.type === 2 || entry.type === 3) {
        if (!earliestTheatricalDate || iso < earliestTheatricalDate) {
          earliestTheatricalDate = iso;
        }
        if (iso <= todayIso) hasTheatricalRelease = true;
      } else if (entry.type === 4) {
        if (!earliestDigitalDate || iso < earliestDigitalDate) {
          earliestDigitalDate = iso;
        }
        if (iso <= todayIso) hasDigitalRelease = true;
      } else if (entry.type === 5) {
        if (iso <= todayIso) hasPhysicalRelease = true;
      }
    }

    return {
      hasTheatricalRelease,
      hasDigitalRelease,
      hasPhysicalRelease,
      earliestTheatricalDate,
      earliestDigitalDate,
    };
  }
}
