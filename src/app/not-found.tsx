import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-elevated text-accent">
        <Compass className="h-8 w-8" />
      </div>
      <h1 className="font-display text-3xl font-bold text-text">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-text-muted">
        The movie, show, or profile you are looking for does not exist or may have moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover"
      >
        Explore Discover
      </Link>
    </div>
  );
}
