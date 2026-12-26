import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, MapPin, Star, User } from "lucide-react";
import { SetupNotice } from "@/components/ui/States";
import {
  buildImageUrl,
  formatDate,
  formatRating,
  formatYear,
} from "@/lib/format";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError, type PersonCredit } from "@/lib/media-provider";
import { parsePositiveInt } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const personId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!personId || !provider.isConfigured()) return { title: "Person" };

  try {
    const person = await provider.getPersonDetail(personId);
    return {
      title: person.name,
      description: person.biography.slice(0, 160) || `Filmography and bio for ${person.name}.`,
    };
  } catch {
    return { title: "Person" };
  }
}

function CreditSection({ title, credits }: { title: string; credits: PersonCredit[] }) {
  if (credits.length === 0) return null;
  return (
    <section className="space-y-4">
      <h2 className="font-display text-xl font-bold text-text sm:text-2xl">
        {title} ({credits.length})
      </h2>
      <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface">
        {credits.slice(0, 30).map((credit) => (
          <Link
            key={`${credit.mediaType}-${credit.id}-${credit.role}`}
            href={`/${credit.mediaType}/${credit.id}`}
            className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface-elevated"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-text">{credit.title}</div>
              <div className="mt-0.5 text-xs text-text-muted">
                {credit.mediaType === "tv" ? "TV" : "Movie"} • {credit.role}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 text-xs text-text-muted">
              {credit.rating > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-accent">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {formatRating(credit.rating)}
                </span>
              ) : null}
              <span className="w-10 text-right font-mono">{formatYear(credit.releaseDate)}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const personId = parsePositiveInt(id);
  if (!personId) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const { tmdbLanguage } = await getServerI18n();
  let person;
  try {
    person = await provider.getPersonDetail(personId, tmdbLanguage);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const profileUrl = buildImageUrl(person.profilePath, "h632");

  return (
    <div className="space-y-12">
      <section className="flex flex-col gap-8 rounded-3xl border border-border bg-surface p-6 sm:flex-row sm:p-10">
        <div className="relative mx-auto aspect-[2/3] w-56 shrink-0 overflow-hidden rounded-2xl border border-border bg-surface-elevated sm:mx-0 sm:w-64">
          {profileUrl ? (
            <Image
              src={profileUrl}
              alt={person.name}
              fill
              priority
              sizes="256px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted">
              <User className="h-12 w-12" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {person.knownForDepartment}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-text sm:text-5xl">
              {person.name}
            </h1>
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-text-muted">
            {person.birthday ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Born {formatDate(person.birthday)}
                {person.deathday ? ` — Died ${formatDate(person.deathday)}` : ""}
              </span>
            ) : null}
            {person.placeOfBirth ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {person.placeOfBirth}
              </span>
            ) : null}
          </div>

          {person.biography ? (
            <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-text-muted">
              {person.biography}
            </p>
          ) : (
            <p className="text-sm italic text-text-muted">No biography available yet.</p>
          )}
        </div>
      </section>

      {person.knownFor.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-text sm:text-2xl">Known For</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {person.knownFor.slice(0, 6).map((credit) => {
              const poster = buildImageUrl(credit.posterPath, "w342") ?? "/images/poster-fallback.svg";
              return (
                <Link
                  key={`${credit.mediaType}-${credit.id}`}
                  href={`/${credit.mediaType}/${credit.id}`}
                  className="group space-y-2"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border border-border bg-surface-elevated">
                    <Image
                      src={poster}
                      alt={credit.title}
                      fill
                      sizes="180px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="line-clamp-1 text-sm font-semibold text-text group-hover:text-accent">
                    {credit.title}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <CreditSection title="Movie Credits" credits={person.movieCredits} />
      <CreditSection title="TV Credits" credits={person.tvCredits} />
    </div>
  );
}
