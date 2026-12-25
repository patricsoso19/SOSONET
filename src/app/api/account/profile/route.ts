import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/crypto";
import { clearSessionCookie, getRequestUser } from "@/lib/auth/session";
import {
  deleteUserAccount,
  updateUserPassword,
  updateUserProfile,
} from "@/lib/auth/store";
import { toPublicUserProfile } from "@/lib/auth/types";

export const dynamic = "force-dynamic";

const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120).optional(),
  avatarUrl: z
    .string()
    .trim()
    .url()
    .refine((u) => u.startsWith("https://") || u.startsWith("http://"), {
      message: "Avatar URL must use http or https.",
    })
    .nullable()
    .optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters long.")
    .max(128)
    .regex(/[a-zA-Z]/, "New password must include at least one letter.")
    .regex(/[0-9]/, "New password must include at least one number.")
    .optional(),
});

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json(
    { user: toPublicUserProfile(user) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
      { status: 400 },
    );
  }

  let updatedUser = user;
  if (parsed.data.fullName !== undefined || parsed.data.avatarUrl !== undefined) {
    const res = await updateUserProfile(user.id, {
      fullName: parsed.data.fullName,
      avatarUrl: parsed.data.avatarUrl,
    });
    if (res) updatedUser = res;
  }

  if (parsed.data.newPassword) {
    if (user.passwordHash) {
      if (!parsed.data.currentPassword || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
      }
    }
    const res = await updateUserPassword(user.id, parsed.data.newPassword);
    if (res) updatedUser = res;
  }

  return NextResponse.json({ user: toPublicUserProfile(updatedUser) });
}

export async function DELETE(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await deleteUserAccount(user.id);
  const response = NextResponse.json({ deleted: true });
  clearSessionCookie(response, request);
  return response;
}
