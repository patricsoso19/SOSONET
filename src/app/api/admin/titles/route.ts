import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { createManagedTitle, listManagedTitles } from "@/lib/catalog/store";
import { managedTitleInputSchema } from "@/lib/catalog/types";

export const dynamic = "force-dynamic";

function revalidateCatalogPaths(mediaType?: "movie" | "tv", tmdbId?: number | null, id?: string) {
  revalidatePath("/");
  revalidatePath("/movies");
  revalidatePath("/tv");
  revalidatePath("/k-dramas");
  if (mediaType && tmdbId) {
    revalidatePath(`/${mediaType}/${tmdbId}`);
  }
  if (mediaType && id) {
    revalidatePath(`/${mediaType}/custom-${id}`);
  }
}

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const titles = await listManagedTitles();
  return NextResponse.json({ titles });
}

export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = managedTitleInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid title details.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const created = await createManagedTitle(parsed.data);
    revalidateCatalogPaths(created.mediaType, created.tmdbId, created.id);
    return NextResponse.json({ title: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save title." },
      { status: 409 },
    );
  }
}
