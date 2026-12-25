import { NextRequest, NextResponse } from "next/server";
import { consumePasswordResetToken } from "@/lib/auth/store";
import { resetPasswordSchema } from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-reset:${clientId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check your reset details." },
      { status: 400 },
    );
  }

  const user = await consumePasswordResetToken(parsed.data.token, parsed.data.password);
  if (!user) {
    return NextResponse.json(
      { error: "This password reset link is invalid or has expired." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    message: "Your password has been reset successfully. You can now sign in.",
  });
}
