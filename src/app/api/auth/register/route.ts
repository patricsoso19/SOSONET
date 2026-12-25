import { NextRequest, NextResponse } from "next/server";
import { sendTransactionalEmail } from "@/lib/auth/providers";
import { getSiteOrigin, setSessionCookie } from "@/lib/auth/session";
import {
  createEmailUser,
  createUserSession,
  createVerificationToken,
} from "@/lib/auth/store";
import { registerEmailSchema, toPublicUserProfile } from "@/lib/auth/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`auth-register:${clientId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = registerEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check your registration details." },
      { status: 400 },
    );
  }

  try {
    const user = await createEmailUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
    });

    const verifyToken = await createVerificationToken(
      user.id,
      "email_verify",
      24 * 60 * 60 * 1000,
    );
    const verifyUrl = `${getSiteOrigin(request)}/account/verify-email?token=${encodeURIComponent(verifyToken)}`;
    const emailResult = await sendTransactionalEmail({
      to: user.email!,
      subject: "Verify your SosoNet email address",
      text: `Hi ${user.fullName}, verify your SosoNet email address by visiting: ${verifyUrl}`,
      html: `<p>Hi ${user.fullName},</p><p>Welcome to <strong>SosoNet</strong>! Please verify your email address:</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>This link expires in 24 hours.</p>`,
    });

    const session = await createUserSession(user.id, request.headers.get("user-agent"));
    const response = NextResponse.json(
      {
        user: toPublicUserProfile(user),
        emailVerificationSent: emailResult.sent,
        emailVerificationNote: emailResult.sent
          ? "A verification link has been sent to your email address."
          : "Account created! Email verification delivery requires RESEND_API_KEY and EMAIL_FROM to be configured on the server.",
      },
      { status: 201 },
    );
    setSessionCookie(response, session.token, request);
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_EXISTS") {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Unable to create your account right now. Please try again shortly." },
      { status: 500 },
    );
  }
}
