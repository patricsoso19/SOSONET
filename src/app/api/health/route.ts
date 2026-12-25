import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const configured = Boolean(
    process.env.TMDB_READ_ACCESS_TOKEN?.trim() || process.env.TMDB_API_KEY?.trim(),
  );

  return NextResponse.json(
    {
      status: "ok",
      service: "sosonet",
      provider: {
        name: "tmdb",
        configured,
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
