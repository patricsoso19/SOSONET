"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="font-display text-2xl font-bold text-text">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-text-muted">
        We could not complete this page request. The server has recorded the failure for investigation.
      </p>
      {error.digest ? (
        <p className="mt-3 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs text-text-muted">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={reset} variant="primary">
          <RotateCcw className="h-4 w-4" />
          Try Again
        </Button>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text hover:bg-surface-elevated"
        >
          Back to Discover
        </Link>
      </div>
    </div>
  );
}
