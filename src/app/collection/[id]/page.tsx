import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { MediaCard } from "@/components/media/MediaCard";
import { SetupNotice } from "@/components/ui/States";
import { buildImageUrl } from "@/lib/format";
import { getServerI18n } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { parsePositiveInt } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const collectionId = parsePositiveInt(id);
  const provider = getMediaProvider();
  if (!collectionId || !provider.isConfigured()) return { title: "Collection" };

  try {
    const collection = await provider.getCollectionDetail(collectionId);
    return {
      title: collection.name,
      description: collection.overview || `Browse all titles in ${collection.name}.`,
    };
  } catch {
    return { title: "Collection" };
  }
}

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const collectionId = parsePositiveInt(id);
  if (!collectionId) notFound();

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return (
      <div className="py-10">
        <SetupNotice />
      </div>
    );
  }

  const { tmdbLanguage } = await getServerI18n();
  let collection;
  try {
    collection = await provider.getCollectionDetail(collectionId, tmdbLanguage);
  } catch (error) {
    if (error instanceof MediaProviderError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const backdropUrl = buildImageUrl(collection.backdropPath, "original");

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-[#0b1019] p-8 text-white sm:p-12">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={collection.name}
            fill
            priority
            sizes="1280px"
            className="object-cover opacity-35"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c12] via-[#090c12]/70 to-transparent" />
        <div className="relative max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Franchise Collection • {collection.parts.length} films
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">{collection.name}</h1>
          {collection.overview ? (
            <p className="text-sm leading-relaxed text-slate-200">{collection.overview}</p>
          ) : null}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
        {collection.parts.map((part) => (
          <MediaCard key={part.id} media={part} />
        ))}
      </div>
    </div>
  );
}
