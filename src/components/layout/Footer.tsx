import Link from "next/link";
import { Clapperboard } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-surface/50 pb-20 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast">
                <Clapperboard className="h-4 w-4" />
              </span>
              <span className="font-display text-base font-bold tracking-tight text-text">
                SOSO<span className="text-accent">NET</span>
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-text-muted">
              A modern movie and TV discovery platform for exploring titles, trailers, cast
              filmographies, and official where-to-watch availability.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">Explore</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/" className="hover:text-text">Discover</Link></li>
                <li><Link href="/movies" className="hover:text-text">Movies</Link></li>
                <li><Link href="/tv" className="hover:text-text">TV Shows</Link></li>
                <li><Link href="/search" className="hover:text-text">Search</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">Personal</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/library" className="hover:text-text">Watchlist</Link></li>
                <li><Link href="/library?tab=favorites" className="hover:text-text">Favorites</Link></li>
                <li><Link href="/library?tab=history" className="hover:text-text">Recently Viewed</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">Platform</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/about" className="hover:text-text">About & Attribution</Link></li>
                <li><a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="hover:text-text">TMDB API</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center">
          <p>
            This product uses the{" "}
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-text hover:text-accent"
            >
              TMDB API
            </a>{" "}
            but is not endorsed or certified by TMDB.
          </p>
          <p>© {new Date().getFullYear()} SOSONET</p>
        </div>
      </div>
    </footer>
  );
}
