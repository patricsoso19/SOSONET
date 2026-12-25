import { NextRequest, NextResponse } from "next/server";
import { findOverrideByTmdb } from "@/lib/catalog/store";
import { pickPrimaryOfficialTrailer } from "@/lib/homepage-catalog";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { mediaTypeSchema, parsePositiveInt } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ type: string; id: string }> },
) {
  const { type, id } = await context.params;
  const parsedType = mediaTypeSchema.safeParse(type);
  const numericId = parsePositiveInt(id);

  if (!parsedType.success || !numericId) {
    return NextResponse.json({ error: "Invalid media type or ID." }, { status: 400 });
  }

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json(
      { error: "Metadata provider is not configured." },
      { status: 503 },
    );
  }

  try {
    const [videos, override] = await Promise.all([
      provider.getVideos(parsedType.data, numericId),
      findOverrideByTmdb(parsedType.data, numericId),
    ]);
    const primaryTrailer = pickPrimaryOfficialTrailer(
      videos,
      override && override.availabilityStatus !== "draft" ? override.trailerUrl : null,
    );
    return NextResponse.json(
      { videos, primaryTrailer },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    if (error instanceof MediaProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to load trailers right now." }, { status: 500 });
  }
}
