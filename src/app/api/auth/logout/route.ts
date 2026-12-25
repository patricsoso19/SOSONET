import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, USER_SESSION_COOKIE } from "@/lib/auth/session";
import { deleteSessionToken } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(USER_SESSION_COOKIE)?.value;
  await deleteSessionToken(token);
  const response = NextResponse.json({ authenticated: false });
  clearSessionCookie(response, request);
  return response;
}
