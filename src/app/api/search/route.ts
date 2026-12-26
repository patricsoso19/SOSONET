import { NextRequest, NextResponse } from "next/server";
import { listPublishedManagedTitles } from "@/lib/catalog/store";
import { getTmdbLanguageForLocale, isSupportedLocale } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { checkRateLimit, getClientIdentifier, searchQuerySchema } from "@/lib/security";
import { dedupeAndRankSearchResults, filterLocalCatalogByQuery } from "@/lib/search-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`search:${clientId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many search requests. Please slow down." },
      { status: 429 },
    );
  }

  const parsed = searchQuerySchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    page: request.nextUrl.searchParams.get("page") ?? 1,
    type: request.nextUrl.searchParams.get("type") ?? "all",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search query parameters." },
      { status: 400 },
    );
  }

  const provider = getMediaProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json(
      { error: "Search service is temporarily unavailable." },
      { status: 503 },
    );
  }

  const requestedLang = request.nextUrl.searchParams.get("lang");
  const locale = isSupportedLocale(requestedLang) ? requestedLang : await getServerLocale();
  const tmdbLanguage = getTmdbLanguageForLocale(locale);

  try {
    const [remoteRes, localRes] = await Promise.allSettled([
      parsed.data.type === "all"
        ? provider.searchMulti(parsed.data.q, parsed.data.page, tmdbLanguage)
        : provider.searchByType(parsed.data.type, parsed.data.q, parsed.data.page, tmdbLanguage),
      parsed.data.page === 1 ? listPublishedManagedTitles() : Promise.resolve([]),
    ]);

    if (remoteRes.status === "rejected") {
      throw remoteRes.reason;
    }

    const localMatches =
      localRes.status === "fulfilled"
        ? filterLocalCatalogByQuery(localRes.value, parsed.data.q, parsed.data.type)
        : [];

    const rankedResults =
      parsed.data.page === 1
        ? dedupeAndRankSearchResults(
            [...localMatches, ...remoteRes.value.results],
            parsed.data.q,
          )
        : dedupeAndRankSearchResults(remoteRes.value.results, parsed.data.q);

    return NextResponse.json(
      {
        ...remoteRes.value,
        results: rankedResults,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    if (error instanceof MediaProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Search service is temporarily unavailable." },
      { status: 500 },
    );
  }
}
