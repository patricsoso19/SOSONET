import { NextRequest, NextResponse } from "next/server";
import { generateSixDigitOtp } from "@/lib/auth/crypto";
import { getSmsConfig, sendSmsOtp } from "@/lib/auth/providers";
import { savePhoneOtp } from "@/lib/auth/store";
import { normalizePhoneNumber, phoneRequestOtpSchema } from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!getSmsConfig()) {
    return NextResponse.json(
      {
        error:
          "Phone OTP verification is not configured on this server yet. Set TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER or AFRICASTALKING_API_KEY/AFRICASTALKING_USERNAME.",
        code: "SMS_UNCONFIGURED",
      },
      { status: 503 },
    );
  }

  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-otp-req:${clientId}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = phoneRequestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter a valid phone number." },
      { status: 400 },
    );
  }

  const phoneE164 = normalizePhoneNumber(parsed.data.phone, parsed.data.defaultCountryCode);
  if (!phoneE164) {
    return NextResponse.json(
      {
        error:
          "Please enter a valid phone number (e.g. +255 712 345 678 or 0712 345 678 for Tanzania).",
      },
      { status: 400 },
    );
  }

  const phoneLimit = checkRateLimit(`auth-otp-phone:${phoneE164}`, 3, 10 * 60_000);
  if (!phoneLimit.allowed) {
    return NextResponse.json(
      { error: "Too many codes requested for this number. Please try again later." },
      { status: 429 },
    );
  }

  const code = generateSixDigitOtp();
  await savePhoneOtp({
    phone: phoneE164,
    code,
    fullName: parsed.data.fullName ?? null,
    ttlMs: 10 * 60 * 1000,
  });

  const sms = await sendSmsOtp(phoneE164, code);
  if (!sms.sent) {
    return NextResponse.json(
      { error: "Unable to deliver the SMS verification code right now. Please try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    sent: true,
    phone: phoneE164,
    message: `A 6-digit verification code has been sent to ${phoneE164}.`,
  });
}
