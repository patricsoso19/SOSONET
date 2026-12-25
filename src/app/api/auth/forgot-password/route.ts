import { NextRequest, NextResponse } from "next/server";
import { getEmailDeliveryConfig, sendTransactionalEmail } from "@/lib/auth/providers";
import { getSiteOrigin } from "@/lib/auth/session";
import { createVerificationToken, findUserByEmail } from "@/lib/auth/store";
import { forgotPasswordSchema } from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-forgot:${clientId}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter a valid email address." },
      { status: 400 },
    );
  }

  if (!getEmailDeliveryConfig()) {
    return NextResponse.json(
      {
        error:
          "Password reset email delivery is not configured on this server yet (missing RESEND_API_KEY and EMAIL_FROM).",
        code: "EMAIL_UNCONFIGURED",
      },
      { status: 503 },
    );
  }

  const user = await findUserByEmail(parsed.data.email);
  // Always return generic success message to prevent email enumeration
  if (user && user.email) {
    const token = await createVerificationToken(user.id, "password_reset", 60 * 60 * 1000);
    const resetUrl = `${getSiteOrigin(request)}/account/reset-password?token=${encodeURIComponent(token)}`;
    await sendTransactionalEmail({
      to: user.email,
      subject: "Reset your SosoNet password",
      text: `Reset your SosoNet password using this link (expires in 1 hour): ${resetUrl}`,
      html: `<p>Hi ${user.fullName},</p><p>Click below to reset your <strong>SosoNet</strong> password:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>`,
    });
  }

  return NextResponse.json({
    message:
      "If an account exists for that email address, a password reset link has been sent.",
  });
}
