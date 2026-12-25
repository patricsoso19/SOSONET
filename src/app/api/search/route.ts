import { NextRequest, NextResponse } from "next/server";
import { getMediaProvider, MediaProviderError } from "@/lib/media-provider";
import { checkRateLimit, getClientIdentifier, searchQuerySchema } from "@/lib/security";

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
      { error: "Metadata provider is not configured." },
      { status: 503 },
    );
  }

  try {
    const result =
      parsed.data.type === "all"
        ? await provider.searchMulti(parsed.data.q, parsed.data.page)
        : await provider.searchByType(parsed.data.type, parsed.data.q, parsed.data.page);

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    if (error instanceof MediaProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Search service is temporarily unavailable." }, { status: 500 });
  }
}
