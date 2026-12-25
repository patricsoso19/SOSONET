import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth/crypto";
import { setSessionCookie } from "@/lib/auth/session";
import { createUserSession, findUserByEmail } from "@/lib/auth/store";
import { loginEmailSchema, toPublicUserProfile } from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-login:${clientId}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = loginEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter your email and password." },
      { status: 400 },
    );
  }

  const user = await findUserByEmail(parsed.data.email);
  if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid email address or password." }, { status: 401 });
  }

  const session = await createUserSession(user.id, request.headers.get("user-agent"));
  const response = NextResponse.json({ user: toPublicUserProfile(user) });
  setSessionCookie(response, session.token, request);
  return response;
}
