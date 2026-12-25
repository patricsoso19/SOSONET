import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeEmailVerificationToken } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

const verifySchema = z.object({
  token: z.string().trim().min(16).max(200),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification token." }, { status: 400 });
  }

  const user = await consumeEmailVerificationToken(parsed.data.token);
  if (!user) {
    return NextResponse.json(
      { error: "This verification link is invalid or has expired." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    verified: true,
    message: "Your email address has been verified.",
  });
}
