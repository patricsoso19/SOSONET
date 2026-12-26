import "server-only";
import type { z } from "zod";
import { getPublicConfig, getTmdbCredentials } from "@/lib/env";
import { MediaProviderError } from "../types";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_RETRIES = 2;

export interface TmdbRequestOptions {
  params?: Record<string, string | number | boolean | undefined>;
  revalidate: number;
  schema: z.ZodTypeAny;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function tmdbFetch<T extends z.ZodTypeAny>(
  path: string,
  options: Omit<TmdbRequestOptions, "schema"> & { schema: T },
): Promise<z.infer<T>> {
  const credentials = getTmdbCredentials();
  if (!credentials) {
    throw new MediaProviderError(
      "UNCONFIGURED",
      "TMDB credentials are not configured. Set TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY in .env.local.",
      503,
    );
  }

  const { defaultLanguage } = getPublicConfig();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${TMDB_BASE_URL}${normalizedPath}`);

  if (!options.params?.language) {
    url.searchParams.set("language", defaultLanguage);
  }

  if (options.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: HeadersInit = {
    Accept: "application/json",
  };

  if (credentials.mode === "bearer") {
    headers.Authorization = `Bearer ${credentials.value}`;
  } else {
    url.searchParams.set("api_key", credentials.value);
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const response = await fetch(url.toString(), {
        headers,
        signal: controller.signal,
        next: { revalidate: options.revalidate },
      });

      clearTimeout(timeoutId);

      if (response.status === 404) {
        throw new MediaProviderError("NOT_FOUND", "The requested title could not be found.", 404);
      }

      if (response.status === 401 || response.status === 403) {
        throw new MediaProviderError(
          "UPSTREAM_ERROR",
          "TMDB authentication failed. Verify your server API token.",
          502,
        );
      }

      if (response.status === 429) {
        if (attempt < MAX_RETRIES) {
          await sleep(400 * (attempt + 1));
          continue;
        }
        throw new MediaProviderError(
          "RATE_LIMITED",
          "Upstream metadata rate limit reached. Please try again shortly.",
          429,
        );
      }

      if (!response.ok) {
        if (response.status >= 500 && attempt < MAX_RETRIES) {
          await sleep(300 * (attempt + 1));
          continue;
        }
        throw new MediaProviderError(
          "UPSTREAM_ERROR",
          `Metadata provider returned HTTP ${response.status}.`,
          502,
        );
      }

      let json: unknown;
      try {
        json = await response.json();
      } catch {
        throw new MediaProviderError(
          "UPSTREAM_ERROR",
          `Metadata provider returned non-JSON response for ${normalizedPath}.`,
          502,
        );
      }

      const parsed = options.schema.safeParse(json);

      if (!parsed.success) {
        const issueSummary = parsed.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.code} (${issue.message})`)
          .join("; ");
        console.error(`[tmdb] Validation mismatch on ${normalizedPath}: ${issueSummary}`);
        throw new MediaProviderError(
          "VALIDATION_ERROR",
          `Received an unexpected payload from the metadata provider (${normalizedPath}).`,
          502,
        );
      }

      return parsed.data;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof MediaProviderError) {
        throw error;
      }
      lastError = error;
      if (attempt < MAX_RETRIES) {
        await sleep(300 * (attempt + 1));
      }
    }
  }

  const message =
    lastError instanceof Error && lastError.name === "AbortError"
      ? "Metadata provider request timed out."
      : "Unable to reach the metadata provider.";

  throw new MediaProviderError("UPSTREAM_ERROR", message, 502);
}
