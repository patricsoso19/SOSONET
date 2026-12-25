import Image from "next/image";
import { ExternalLink } from "lucide-react";
import type { WatchProvider, WatchProviderGroup } from "@/lib/media-provider/types";
import { buildImageUrl } from "@/lib/format";
import { isSafeExternalUrl } from "@/lib/security";

function ProviderRow({ label, items }: { label: string; items: WatchProvider[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
        {label}
      </div>
      <div className="flex flex-wrap gap-2.5">
        {items.map((provider) => {
          const logoUrl = buildImageUrl(provider.logoPath, "w92");
          return (
            <div
              key={provider.id}
              title={provider.name}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-bg px-2.5 py-1.5 text-xs font-medium text-text"
            >
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={provider.name}
                  width={22}
                  height={22}
                  className="rounded-md"
                />
              ) : null}
              <span>{provider.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WatchProvidersPanel({ providers }: { providers: WatchProviderGroup | null }) {
  if (!providers) return null;

  return (
    <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-text">
            Where to Watch ({providers.region})
          </h2>
          <p className="text-xs text-text-muted">Official availability data provided via JustWatch / TMDB</p>
        </div>
        {providers.link && isSafeExternalUrl(providers.link) ? (
          <a
            href={providers.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent-hover"
          >
            View options
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : null}
      </div>

      <div className="space-y-4">
        <ProviderRow label="Stream" items={providers.flatrate} />
        <ProviderRow label="Rent" items={providers.rent} />
        <ProviderRow label="Buy" items={providers.buy} />
      </div>
    </section>
  );
}
