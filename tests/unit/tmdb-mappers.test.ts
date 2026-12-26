import { describe, expect, it } from "vitest";
import movieDetailFixture from "../fixtures/tmdb-movie-detail.json";
import {
  tmdbCollectionDetailSchema,
  tmdbGenresResponseSchema,
  tmdbMovieDetailSchema,
  tmdbPersonDetailSchema,
  tmdbSeasonDetailSchema,
  tmdbTvDetailSchema,
} from "@/lib/media-provider/tmdb/schemas";
import {
  mapMovieDetail,
  mapMultiSearchResults,
  mapVideos,
  mapWatchProviders,
} from "@/lib/media-provider/tmdb/mappers";

describe("TMDB schema and mapper layer", () => {
  it("parses and maps a full movie detail payload into a normalized DTO", () => {
    const parsed = tmdbMovieDetailSchema.parse(movieDetailFixture);
    const dto = mapMovieDetail(parsed, "US");

    expect(dto.mediaType).toBe("movie");
    expect(dto.title).toBe("The Matrix");
    expect(dto.runtime).toBe(136);
    expect(dto.collection?.name).toBe("The Matrix Collection");
    expect(dto.cast[0]?.name).toBe("Keanu Reeves");
    expect(dto.crew).toHaveLength(1);
    expect(dto.crew[0]?.role).toBe("Director");
    expect(dto.watchProviders?.flatrate[0]?.name).toBe("Max");
    expect(dto.recommendations[0]?.title).toBe("The Matrix Reloaded");
  });

  it("prioritizes official YouTube trailers and filters non-YouTube items", () => {
    const videos = mapVideos(movieDetailFixture.videos.results);
    expect(videos).toHaveLength(2);
    expect(videos[0]?.key).toBe("vKQi3bBA1y8");
    expect(videos[0]?.type).toBe("Trailer");
  });

  it("falls back to US watch providers when the requested region is unavailable", () => {
    const providers = mapWatchProviders(movieDetailFixture["watch/providers"], "GB");
    expect(providers?.region).toBe("US");
    expect(providers?.rent[0]?.name).toBe("Apple TV");
  });

  it("maps mixed multi-search results cleanly and skips invalid entries", () => {
    const results = mapMultiSearchResults([
      { id: 1, media_type: "movie", title: "Arrival", release_date: "2016-11-11", vote_average: 7.6 },
      { id: 2, media_type: "tv", name: "Severance", first_air_date: "2022-02-18", vote_average: 8.4 },
      { id: 3, media_type: "person", name: "Denis Villeneuve", known_for_department: "Directing" },
      { broken: true },
    ]);

    expect(results).toHaveLength(3);
    expect(results[0]?.mediaType).toBe("movie");
    expect(results[1]?.mediaType).toBe("tv");
    expect(results[2]?.mediaType).toBe("person");
  });

  it("parses valid TMDB sw-TZ genre payloads with null localized names without crashing", () => {
    const swPayload = {
      genres: [
        { id: 28, name: null },
        { id: 12, name: null },
        { id: 16, name: "" },
        { id: 18, name: "Drama" },
      ],
    };
    const parsed = tmdbGenresResponseSchema.parse(swPayload);
    expect(parsed.genres).toEqual([
      { id: 28, name: "" },
      { id: 12, name: "" },
      { id: 16, name: "" },
      { id: 18, name: "Drama" },
    ]);
  });

  it("still rejects genuinely malformed TMDB genre payloads", () => {
    expect(tmdbGenresResponseSchema.safeParse({ genres: [{ name: "Action" }] }).success).toBe(false);
    expect(tmdbGenresResponseSchema.safeParse({ genres: "not-an-array" }).success).toBe(false);
    expect(tmdbGenresResponseSchema.safeParse(null).success).toBe(false);
  });

  it("safely parses nullable metadata fields on TV, season, person, and collection schemas", () => {
    expect(
      tmdbTvDetailSchema.safeParse({
        id: 1399,
        name: null,
        genres: [{ id: 18, name: null }],
        seasons: [{ id: 1, season_number: 1, name: null, episode_count: 10 }],
      }).success,
    ).toBe(true);
    expect(
      tmdbSeasonDetailSchema.safeParse({
        id: 1,
        season_number: 1,
        name: null,
        episodes: [{ id: 10, episode_number: 1, season_number: 1, name: null }],
      }).success,
    ).toBe(true);
    expect(
      tmdbPersonDetailSchema.safeParse({ id: 287, name: "Brad Pitt", homepage: null }).success,
    ).toBe(true);
    expect(
      tmdbCollectionDetailSchema.safeParse({ id: 10, name: null, parts: [] }).success,
    ).toBe(true);
  });
});
