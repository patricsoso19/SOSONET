import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { recordUserHistory, recordUserSearchQuery } from "@/lib/auth/store";
import { userMediaEntrySchema } from "@/lib/auth/types";
import { z } from "zod";

export const dynamic = "force-dynamic";

const historyBodySchema = z.union([
  z.object({ type: z.literal("search"), query: z.string().trim().min(2).max(120) }),
  z.object({ type: z.literal("media").optional(), item: userMediaEntrySchema }),
]);

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const continueWatching = user.history.filter(
    (item) => !item.completed && (item.progressPercent ?? 0) > 0 && (item.progressPercent ?? 0) < 95,
  );
  const completed = user.history.filter((item) => Boolean(item.completed));

  return NextResponse.json(
    {
      history: user.history,
      continueWatching,
      completed,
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

  const parsed = historyBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid history entry." }, { status: 400 });
  }

  if ("query" in parsed.data) {
    await recordUserSearchQuery(user.id, parsed.data.query);
    return NextResponse.json({ ok: true });
  }

  const updated = await recordUserHistory(user.id, parsed.data.item);
  return NextResponse.json({ history: updated ?? [] });
}
