import { NextRequest, NextResponse } from "next/server";
import { getAuthProvidersStatus } from "@/lib/auth/providers";
import { getRequestUser } from "@/lib/auth/session";
import { toPublicUserProfile } from "@/lib/auth/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  return NextResponse.json(
    {
      authenticated: Boolean(user),
      user: user ? toPublicUserProfile(user) : null,
      providers: getAuthProvidersStatus(),
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
