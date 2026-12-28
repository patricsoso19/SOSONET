import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";
import { searchInternetArchiveCandidates } from "@/lib/media-acquisition/internet-archive";

export const dynamic = "force-dynamic";

const searchSchema = z.object({
  title: z.string().trim().min(2).max(180),
  year: z.number().int().min(1888).max(2100).nullable().optional(),
  limit: z.number().int().min(1).max(25).default(10),
});

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  const rate = checkRateLimit("media-acquisition-search:" + getClientIdentifier(request.headers), 12, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Media source search rate limit reached." }, { status: 429 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid search request.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  try {
    const result = await searchInternetArchiveCandidates(parsed.data);
    return NextResponse.json({ ...result, provider: "internet_archive", rightsVerified: false, acquisitionEnabled: false }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Source search failed." }, { status: 502 });
  }
}