# SOSONET Architecture

## Overview

SOSONET is a single-deployable **Next.js App Router** application serving SSR/ISR pages alongside validated server-side BFF endpoints (`/api/*`). External movie/TV metadata is fetched exclusively on the server through a normalized `MediaProvider` adapter.

## System Boundaries

1. **Secret Boundary**
   - `src/lib/env.ts` and `src/lib/media-provider/tmdb/*` import `server-only`.
   - Secret API credentials (`TMDB_READ_ACCESS_TOKEN`, `TMDB_API_KEY`) must never use the `NEXT_PUBLIC_` prefix.
2. **Provider Adapter Boundary**
   - Raw TMDB payloads are parsed by Zod schemas (`schemas.ts`) and mapped to domain DTOs (`types.ts`) inside `mappers.ts`.
   - UI components never depend on raw upstream field names.
3. **Storage Boundary**
   - Guest Personal Library features (`Watchlist`, `Favorites`, `History`) use the versioned browser `localStorage` repository.
   - Authenticated account records, sessions, verification tokens, phone OTP, preferences and account library use the server-only Supabase PostgREST adapter when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
   - Local JSON auth storage remains a local-development fallback only; it is not durable on Netlify serverless hosting.
4. **URL State**
   - Filters, sort order, pagination, and search queries are persisted in URL query parameters for shareability and server rendering.

## Caching Strategy

| Data Category | Revalidation TTL |
| --- | --- |
| Genres / metadata catalogs | 24 hours (`86400s`) |
| Trending (day / week) | 30 minutes (`1800s`) |
| Now playing / airing today / upcoming | 1 hour (`3600s`) |
| Movie / TV / season / person details | 6 hours (`21600s`) |
| Watch providers | 12 hours (`43200s`) |
| Interactive search proxy | 5 minutes (`300s`) |

## Security Headers

Configured in `next.config.ts`:
- `Content-Security-Policy` scoped to `'self'`, `image.tmdb.org`, and `www.youtube-nocookie.com`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy` denying unused device APIs

## Milestones

- **M0**: Repository governance (`.gitignore`, `.env.example`, `README.md`, `docs/architecture.md`)
- **M1**: Next.js scaffold, TypeScript strict config, Tailwind CSS, Vitest, Playwright, GitHub Actions CI
- **M2**: Server-only env, TMDB adapter, Zod schemas, caching tiers, security helpers, offline fixture tests
- **M3**: Design tokens, theme system, responsive layout shell, reusable media components
- **M4**: Discovery home, faceted browse (`/movies`, `/tv`), instant search (`Ctrl/Cmd+K`) & `/search`
- **M5**: Detail pages (movie, TV, season, person, collection), trailer modal, watch providers, SEO (`sitemap.ts`, `robots.ts`)
- **M6**: Personal library (`/library`), E2E smoke tests, polish & production verification
