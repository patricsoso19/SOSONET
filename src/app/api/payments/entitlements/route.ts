import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { listUserEntitlements } from "@/lib/payments/supabase";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  try {
    const entitlements = await listUserEntitlements(user.id);
    return NextResponse.json(entitlements, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Purchase history is temporarily unavailable." }, { status: 503 });
  }
}
