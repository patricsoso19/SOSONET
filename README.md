# SOSONET

A modern, scalable movie and TV discovery platform built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**.

> SOSONET is a metadata, trailer, and official watch-availability discovery platform. It does not host or stream copyrighted video content.

## Features

- **Discovery Home** — Hero spotlight with trailer preview, trending movies & TV (day/week), now playing, airing today, top rated, and upcoming rails.
- **Multi-Facet Browse** — Dedicated Movies (`/movies`) and TV (`/tv`) catalogs with genre, year, language, rating, and sort filters synced to the URL.
- **Instant Multi-Search** — Debounced command palette (`Ctrl/Cmd+K`) and full `/search` results across movies, TV shows, and people.
- **Rich Detail Pages** — Movies, TV shows, seasons & episodes, cast/crew profiles, and franchise collections with privacy-enhanced YouTube trailer embeds and regional watch providers.
- **Personal Library** — Watchlist, Favorites, and Recently Viewed stored locally behind a swappable repository interface ready for Phase 2 cloud sync.
- **Theme & Accessibility** — Dark-first cinematic design with light mode toggle, keyboard navigation, ARIA landmarks, and reduced-motion support.

## Architecture & Security

- **Server-only API boundary** — All TMDB requests execute in Server Components or validated `/api/*` Route Handlers; secrets never reach the browser.
- **Provider adapter** — External responses are validated with `zod` and mapped into normalized domain DTOs under `src/lib/media-provider/`.
- **Full specification** — See [`docs/architecture.md`](./docs/architecture.md).

## Getting Started

### Prerequisites

- Node.js `>= 20` (tested on `v26.15.0`)
- npm `>= 10`
- A free [TMDB API](https://www.themoviedb.org/settings/api) Read Access Token (v4)

### Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from the template:

   ```bash
   cp .env.example .env.local
   ```

   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*

3. Add your `TMDB_READ_ACCESS_TOKEN` to `.env.local`. Never commit `.env.local`.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:3000`.

> If no TMDB token is configured yet, the app still starts and builds cleanly and displays a clear setup notice instead of crashing.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run build` | Create production build |
| `npm run start` | Run production server |
| `npm run lint` | Run ESLint checks |
| `npm run typecheck` | Run TypeScript strict type check |
| `npm run test` | Run Vitest unit & component tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |

## Attribution

This product uses the [TMDB API](https://www.themoviedb.org/) but is not endorsed or certified by TMDB.
