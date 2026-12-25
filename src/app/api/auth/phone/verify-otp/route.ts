import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { createUserSession, upsertVerifiedPhoneUser, verifyPhoneOtp } from "@/lib/auth/store";
import {
  normalizePhoneNumber,
  phoneVerifyOtpSchema,
  toPublicUserProfile,
} from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-otp-verify:${clientId}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = phoneVerifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter a valid 6-digit code." },
      { status: 400 },
    );
  }

  const phoneE164 = normalizePhoneNumber(parsed.data.phone, parsed.data.defaultCountryCode);
  if (!phoneE164) {
    return NextResponse.json({ error: "Invalid phone number format." }, { status: 400 });
  }

  const verification = await verifyPhoneOtp(phoneE164, parsed.data.code);
  if (!verification.ok) {
    return NextResponse.json({ error: verification.reason }, { status: 401 });
  }

  const user = await upsertVerifiedPhoneUser({
    phone: phoneE164,
    fullName: parsed.data.fullName ?? verification.fullName,
  });

  const session = await createUserSession(user.id, request.headers.get("user-agent"));
  const response = NextResponse.json({
    verified: true,
    user: toPublicUserProfile(user),
  });
  setSessionCookie(response, session.token, request);
  return response;
}
