import { NextRequest, NextResponse } from "next/server";
import { createTitleRequest, listTitleRequests, titleRequestInputSchema } from "@/lib/catalog/requests";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const requests = await listTitleRequests();
  return NextResponse.json({ requests });
}

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`title-request:${clientId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many title requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = titleRequestInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter a valid title." },
      { status: 400 },
    );
  }

  try {
    const created = await createTitleRequest(parsed.data, null);
    return NextResponse.json(
      {
        request: created,
        message: `"${created.title}" has been requested. Thanks for letting SosoNet know!`,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save your request right now. Please try again shortly." },
      { status: 500 },
    );
  }
}
