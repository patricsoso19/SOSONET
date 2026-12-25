import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { getUserSavedReels } from "@/lib/reels/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const savedReels = await getUserSavedReels(user.id);
  return NextResponse.json({ savedReels }, { headers: { "Cache-Control": "no-store" } });
}
