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

export class TmdbMediaProvider implements MediaProvider {
  readonly name = "tmdb";

  isConfigured(): boolean {
    return isTmdbConfigured();
  }

  async getTrending(
    type: MediaType | "all",
    window: TimeWindow,
    page = 1,
  ): Promise<PaginatedResult<MediaSummary>> {
    const data = await tmdbFetch(`/trending/${type}/${window}`, {
      params: { page },
      revalidate: CACHE_TTL.TRENDING,
      schema: tmdbMediaListSchema,
    });
    const fallback: MediaType = type === "tv" ? "tv" : "movie";
    const items = data.results
      .filter((item) => item.media_type !== "person")
      .map((item) => mapMediaSummary(item, fallback));
    return mapPaginated(data, items);
  }

  async getNowPlayingMovies(page = 1, region?: string): Promise<PaginatedResult<MediaSummary>> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const data = await tmdbFetch("/movie/now_playing", {
      params: { page, region: targetRegion },
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, "movie")),
    );
  }

  async getUpcomingMovies(page = 1, region?: string): Promise<PaginatedResult<MediaSummary>> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const data = await tmdbFetch("/movie/upcoming", {
      params: { page, region: targetRegion },
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, "movie")),
    );
  }

  async getTopRated(type: MediaType, page = 1): Promise<PaginatedResult<MediaSummary>> {
    const data = await tmdbFetch(`/${type}/top_rated`, {
      params: { page },
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, type)),
    );
  }

  async getAiringTodayTv(page = 1): Promise<PaginatedResult<MediaSummary>> {
    const data = await tmdbFetch("/tv/airing_today", {
      params: { page },
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, "tv")),
    );
  }

  async getPopular(type: MediaType, page = 1): Promise<PaginatedResult<MediaSummary>> {
    const data = await tmdbFetch(`/${type}/popular`, {
      params: { page },
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, type)),
    );
  }

  async getGenres(type: MediaType): Promise<Genre[]> {
    const data = await tmdbFetch(`/genre/${type}/list`, {
      revalidate: CACHE_TTL.CATALOG,
      schema: tmdbGenresResponseSchema,
    });
    return data.genres;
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
    };

    if (filters.sortBy?.startsWith("vote_average")) {
      params["vote_count.gte"] = 100;
    }

    if (filters.year) {
      if (filters.type === "movie") {
        params.primary_release_year = filters.year;
      } else {
        params.first_air_date_year = filters.year;
      }
    }

    const data = await tmdbFetch(`/discover/${filters.type}`, {
      params,
      revalidate: CACHE_TTL.LISTING,
      schema: tmdbMediaListSchema,
    });

    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, filters.type)),
    );
  }

  async searchMulti(query: string, page = 1): Promise<PaginatedResult<SearchResultItem>> {
    const data = await tmdbFetch("/search/multi", {
      params: { query, page, include_adult: false },
      revalidate: CACHE_TTL.SEARCH,
      schema: tmdbMultiSearchSchema,
    });
    return mapPaginated(data, mapMultiSearchResults(data.results));
  }

  async searchByType(
    type: "movie" | "tv" | "person",
    query: string,
    page = 1,
  ): Promise<PaginatedResult<SearchResultItem>> {
    if (type === "person") {
      const data = await tmdbFetch("/search/person", {
        params: { query, page, include_adult: false },
        revalidate: CACHE_TTL.SEARCH,
        schema: tmdbPersonListSchema,
      });
      return mapPaginated(data, data.results.map(mapPersonSummary));
    }

    const data = await tmdbFetch(`/search/${type}`, {
      params: { query, page, include_adult: false },
      revalidate: CACHE_TTL.SEARCH,
      schema: tmdbMediaListSchema,
    });
    return mapPaginated(
      data,
      data.results.map((item) => mapMediaSummary(item, type)),
    );
  }

  async getMovieDetail(id: number, region?: string): Promise<MovieDetail> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const data = await tmdbFetch(`/movie/${id}`, {
      params: {
        append_to_response: "videos,credits,watch/providers,recommendations,similar",
      },
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbMovieDetailSchema,
    });
    return mapMovieDetail(data, targetRegion);
  }

  async getTvDetail(id: number, region?: string): Promise<TvDetail> {
    const targetRegion = region ?? getPublicConfig().defaultRegion;
    const data = await tmdbFetch(`/tv/${id}`, {
      params: {
        append_to_response: "videos,credits,watch/providers,recommendations,similar",
      },
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbTvDetailSchema,
    });
    return mapTvDetail(data, targetRegion);
  }

  async getTvSeasonDetail(tvId: number, seasonNumber: number): Promise<SeasonDetail> {
    const data = await tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`, {
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbSeasonDetailSchema,
    });
    return mapSeasonDetail(data);
  }

  async getPersonDetail(id: number): Promise<PersonDetail> {
    const data = await tmdbFetch(`/person/${id}`, {
      params: { append_to_response: "combined_credits" },
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbPersonDetailSchema,
    });
    return mapPersonDetail(data);
  }

  async getCollectionDetail(id: number): Promise<CollectionDetail> {
    const data = await tmdbFetch(`/collection/${id}`, {
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbCollectionDetailSchema,
    });
    return mapCollectionDetail(data);
  }

  async getVideos(type: MediaType, id: number): Promise<VideoItem[]> {
    const data = await tmdbFetch(`/${type}/${id}/videos`, {
      revalidate: CACHE_TTL.DETAIL,
      schema: tmdbVideosResponseSchema,
    });
    return mapVideos(data.results);
  }
}
