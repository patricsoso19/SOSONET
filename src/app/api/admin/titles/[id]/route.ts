import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import {
  deleteManagedTitle,
  getManagedTitleById,
  updateManagedTitle,
} from "@/lib/catalog/store";
import { managedTitleInputSchema } from "@/lib/catalog/types";

export const dynamic = "force-dynamic";

function revalidateAll(mediaType?: "movie" | "tv", tmdbId?: number | null, id?: string) {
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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const title = await getManagedTitleById(id);
  if (!title) {
    return NextResponse.json({ error: "Title not found." }, { status: 404 });
  }
  return NextResponse.json({ title });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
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
    const updated = await updateManagedTitle(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Title not found." }, { status: 404 });
    }
    revalidateAll(updated.mediaType, updated.tmdbId, updated.id);
    return NextResponse.json({ title: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update title." },
      { status: 409 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getManagedTitleById(id);
  const deleted = await deleteManagedTitle(id);
  if (!deleted) {
    return NextResponse.json({ error: "Title not found." }, { status: 404 });
  }
  revalidateAll(existing?.mediaType, existing?.tmdbId, existing?.id);
  return NextResponse.json({ deleted: true });
}
