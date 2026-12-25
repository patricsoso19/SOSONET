import Image from "next/image";
import Link from "next/link";
import { User } from "lucide-react";
import type { CreditPerson } from "@/lib/media-provider/types";
import { buildImageUrl } from "@/lib/format";

export function CastGrid({
  title,
  people,
}: {
  title: string;
  people: CreditPerson[];
}) {
  if (people.length === 0) return null;

  return (
    <section className="space-y-3.5">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text sm:text-xl">
        <span className="h-5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        <span>{title}</span>
      </h2>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1">
        {people.map((person) => {
          const profileUrl = buildImageUrl(person.profilePath, "w185");
          return (
            <Link
              key={`${person.id}-${person.role}`}
              href={`/person/${person.id}`}
              className="group w-[134px] shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-accent/50 sm:w-[148px]"
            >
              <div className="relative aspect-[2/3] w-full bg-surface-elevated">
                {profileUrl ? (
                  <Image
                    src={profileUrl}
                    alt={person.name}
                    fill
                    sizes="152px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-text-muted">
                    <User className="h-8 w-8" />
                  </div>
                )}
              </div>
              <div className="p-3">
                <div className="line-clamp-1 text-sm font-semibold text-text group-hover:text-accent">
                  {person.name}
                </div>
                <div className="mt-0.5 line-clamp-1 text-xs text-text-muted">{person.role}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
