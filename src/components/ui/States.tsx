import type { ReactNode } from "react";
import { Film, KeyRound } from "lucide-react";
import Link from "next/link";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/60 px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-elevated text-text-muted">
        {icon ?? <Film className="h-6 w-6" />}
      </div>
      <h2 className="font-display text-lg font-semibold text-text">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-text-muted">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function SetupNotice({ context }: { context?: string }) {
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-accent/30 bg-surface p-8 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <KeyRound className="h-6 w-6" />
        </div>
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-text">
            Connect TMDB API to activate SosoNet
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            {context ?? "No metadata API credentials were detected in your environment."} SosoNet
            keeps all API keys strictly server-side — copy{" "}
            <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-text">
              .env.example
            </code>{" "}
            to{" "}
            <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-text">
              .env.local
            </code>{" "}
            and add your{" "}
            <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-text">
              TMDB_READ_ACCESS_TOKEN
            </code>{" "}
            (or{" "}
            <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-text">
              TMDB_API_KEY
            </code>
            ), then restart the server.
          </p>
          <div className="overflow-x-auto rounded-xl border border-border bg-bg p-4 font-mono text-xs text-text-muted">
            <div>Copy-Item .env.example .env.local</div>
            <div className="mt-1 break-all text-text">TMDB_READ_ACCESS_TOKEN=&lt;your_tmdb_v4_token&gt;</div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-xs text-text-muted">
            <a
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-accent hover:text-accent-hover underline-offset-4 hover:underline"
            >
              Get a free TMDB API token →
            </a>
            <Link
              href="/about"
              className="font-medium text-text-muted hover:text-text underline-offset-4 hover:underline"
            >
              Read architecture & security info
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
