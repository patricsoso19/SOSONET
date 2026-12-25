import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  TMDB_READ_ACCESS_TOKEN: z.string().trim().optional(),
  TMDB_API_KEY: z.string().trim().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_DEFAULT_REGION: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .default("US"),
  NEXT_PUBLIC_DEFAULT_LANGUAGE: z
    .string()
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/)
    .default("en-US"),
});

export type TmdbCredentials =
  | { mode: "bearer"; value: string }
  | { mode: "api_key"; value: string };

export function getServerEnv() {
  const parsed = serverEnvSchema.safeParse({
    TMDB_READ_ACCESS_TOKEN: process.env.TMDB_READ_ACCESS_TOKEN || undefined,
    TMDB_API_KEY: process.env.TMDB_API_KEY || undefined,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    NEXT_PUBLIC_DEFAULT_REGION: process.env.NEXT_PUBLIC_DEFAULT_REGION || "US",
    NEXT_PUBLIC_DEFAULT_LANGUAGE: process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE || "en-US",
  });

  if (!parsed.success) {
    return {
      TMDB_READ_ACCESS_TOKEN: undefined,
      TMDB_API_KEY: undefined,
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      NEXT_PUBLIC_DEFAULT_REGION: "US",
      NEXT_PUBLIC_DEFAULT_LANGUAGE: "en-US",
    };
  }

  return parsed.data;
}

export function getTmdbCredentials(): TmdbCredentials | null {
  const env = getServerEnv();
  if (env.TMDB_READ_ACCESS_TOKEN) {
    return { mode: "bearer", value: env.TMDB_READ_ACCESS_TOKEN };
  }
  if (env.TMDB_API_KEY) {
    return { mode: "api_key", value: env.TMDB_API_KEY };
  }
  return null;
}

export function isTmdbConfigured(): boolean {
  return getTmdbCredentials() !== null;
}

export function getPublicConfig() {
  const env = getServerEnv();
  return {
    siteUrl: env.NEXT_PUBLIC_SITE_URL,
    defaultRegion: env.NEXT_PUBLIC_DEFAULT_REGION,
    defaultLanguage: env.NEXT_PUBLIC_DEFAULT_LANGUAGE,
  };
}
