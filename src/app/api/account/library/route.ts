import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import {
  clearUserBucket,
  removeUserBucketItem,
  toggleUserLibraryBucket,
} from "@/lib/auth/store";
import { userMediaEntrySchema } from "@/lib/auth/types";

export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  bucket: z.enum(["watchlist", "favorites"]),
  item: userMediaEntrySchema,
});

const removeSchema = z.object({
  bucket: z.enum(["watchlist", "favorites", "history"]),
  mediaType: z.enum(["movie", "tv"]).optional(),
  id: z.number().int().positive().optional(),
  clearAll: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json(
    {
      watchlist: user.watchlist,
      favorites: user.favorites,
      history: user.history,
      searchHistory: user.searchHistory,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid library item." }, { status: 400 });
  }

  const updated = await toggleUserLibraryBucket(user.id, parsed.data.bucket, parsed.data.item);
  if (!updated) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({ bucket: parsed.data.bucket, items: updated });
}

export async function DELETE(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = removeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid remove request." }, { status: 400 });
  }

  if (parsed.data.clearAll) {
    await clearUserBucket(user.id, parsed.data.bucket);
    return NextResponse.json({ ok: true });
  }

  if (!parsed.data.mediaType || !parsed.data.id) {
    return NextResponse.json({ error: "mediaType and id are required." }, { status: 400 });
  }

  await removeUserBucketItem(user.id, parsed.data.bucket, parsed.data.mediaType, parsed.data.id);
  return NextResponse.json({ ok: true });
}
