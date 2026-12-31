import catalog from "../../data/translated-movies.json";
import type { MediaSummary } from "@/lib/media-provider/types";

export interface TranslatedMovie {
  id: string;
  source: string;
  sourceId: string;
  title: string;
  description: string;
  alternateTitles: string[];
  posterUrl: string;
  releaseYear: string | null;
  genres: string[];
  genreEvidence: "description" | "unverified";
  country: string;
  director: string;
  cast: string;
  runtime: string;
  sourceMetadata: Record<string, string | number | boolean | string[] | number[]>;
}

const records = (catalog as { records: TranslatedMovie[] }).records;
const genreOrder = [
  "Action", "Adventure", "Comedy", "Drama", "Horror", "Thriller", "Romance",
  "Science Fiction", "Fantasy", "Crime", "Mystery", "Animation", "Family",
  "Documentary", "War", "History", "Other",
];

export function getTranslatedMovies(): TranslatedMovie[] {
  return records;
}

export function getTranslatedMovieById(id: string): TranslatedMovie | undefined {
  return records.find((movie) => movie.id === id);
}

export function getTranslatedMovieGenres(): string[] {
  const available = new Set(records.flatMap((movie) => movie.genres));
  return genreOrder.filter((genre) => available.has(genre));
}

export function getTranslatedMoviePoster(movie: TranslatedMovie): string {
  return movie.posterUrl || "/images/poster-fallback.svg";
}

function normalizeSearch(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function fuzzyIncludes(value: string, query: string): boolean {
  const normalizedValue = normalizeSearch(value);
  if (normalizedValue.includes(query)) return true;
  if (query.length < 4) return false;
  const tokens = normalizedValue.split(/\s+/).filter(Boolean);
  return query.split(/\s+/).filter(Boolean).every((queryToken) =>
    tokens.some((token) => token.length >= 4 && levenshtein(token, queryToken) <= (queryToken.length >= 7 ? 2 : 1)),
  );
}

export function filterTranslatedMovies(input: {
  genre?: string;
  query?: string;
} = {}): TranslatedMovie[] {
  const selectedGenre = input.genre && input.genre !== "All Movies" ? input.genre : null;
  const query = normalizeSearch(input.query ?? "");
  return records.filter((movie) => {
    if (selectedGenre && !movie.genres.includes(selectedGenre)) return false;
    if (!query) return true;
    const searchable = [
      movie.title,
      ...movie.alternateTitles,
      ...movie.genres,
      movie.description,
    ];
    return searchable.some((value) => fuzzyIncludes(value, query));
  });
}

export function paginateTranslatedMovies<T>(items: T[], page: number, pageSize: number): T[] {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  return items.slice((safePage - 1) * safePageSize, safePage * safePageSize);
}

export function toTranslatedMediaSummary(movie: TranslatedMovie, index: number): MediaSummary {
  return {
    id: index + 1,
    mediaType: "movie",
    title: movie.title,
    originalTitle: movie.title,
    overview: movie.description,
    posterPath: getTranslatedMoviePoster(movie),
    backdropPath: null,
    releaseDate: null,
    releaseYear: movie.releaseYear,
    rating: 0,
    voteCount: 0,
    popularity: 0,
    originalLanguage: "und",
    genreIds: [],
    adult: false,
    href: `/translated-movies/${encodeURIComponent(movie.id)}`,
    badgeLabel: "Movies za Kutafsiriwa",
  };
}
