import { NextRequest, NextResponse } from "next/server";
import { getTmdbLanguageForLocale, isSupportedLocale } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { checkRateLimit, discoverQuerySchema, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`discover:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many browse requests. Please slow down." },
      { status: 429 },
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsed = discoverQuerySchema.safeParse({
    type: sp.get("type") ?? "movie",
    page: sp.get("page") ?? 1,
    genre: sp.get("genre") || undefined,
    year: sp.get("year") || undefined,
    language: sp.get("language") || undefined,
    originCountry: sp.get("originCountry") || undefined,
    releaseDateGte: sp.get("releaseDateGte") || undefined,
    releaseDateLte: sp.get("releaseDateLte") || undefined,
    voteCountGte: sp.get("voteCountGte") || undefined,
    minRating: sp.get("minRating") || undefined,
    sortBy: sp.get("sortBy") || "popularity.desc",
    region: sp.get("region") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid discover filter parameters." },
      { status: 400 },
    );
  }

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json(
      { error: "Metadata provider is not configured." },
      { status: 503 },
    );
  }

  const requestedLang = sp.get("lang");
  const locale = isSupportedLocale(requestedLang) ? requestedLang : await getServerLocale();
  const uiLanguage = getTmdbLanguageForLocale(locale);

  try {
    const result = await provider.discover({ ...parsed.data, uiLanguage });
    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    if (error instanceof MediaProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Discovery service is temporarily unavailable." },
      { status: 500 },
    );
  }
}
