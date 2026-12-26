import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import {
  addReelComment,
  deleteReelComment,
  editReelComment,
  listReelComments,
  reportReelComment,
} from "@/lib/reels/store";
import { checkCommentModeration, reelIdSchema, sanitizeCommentText } from "@/lib/reels/types";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";

export const dynamic = "force-dynamic";

const createCommentSchema = z.object({
  reelId: reelIdSchema,
  body: z.string().min(1).max(600),
});

const editCommentSchema = z.object({
  action: z.literal("edit").optional(),
  reelId: reelIdSchema,
  commentId: z.string().trim().min(1).max(80),
  body: z.string().min(1).max(600),
});

const reportCommentSchema = z.object({
  action: z.literal("report"),
  reelId: reelIdSchema,
  commentId: z.string().trim().min(1).max(80),
  reason: z.string().trim().min(2).max(300).default("Inappropriate content"),
});

export async function GET(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-comments-read:${clientId}`, 90, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const reelId = request.nextUrl.searchParams.get("reelId") ?? "";
  if (!reelIdSchema.safeParse(reelId).success) {
    return NextResponse.json({ error: "Invalid reel identifier." }, { status: 400 });
  }

  const user = await getRequestUser(request);
  const comments = await listReelComments(reelId, user?.id ?? null);
  return NextResponse.json({ comments }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-comment:${clientId}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "You are commenting too fast. Please wait a moment." },
      { status: 429 },
    );
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in to post a comment." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid comment payload." }, { status: 400 });
  }

  const sanitized = sanitizeCommentText(parsed.data.body);
  const mod = checkCommentModeration(sanitized);
  if (!mod.ok) {
    return NextResponse.json({ error: mod.reason }, { status: 400 });
  }

  const comment = await addReelComment({
    reelId: parsed.data.reelId,
    userId: user.id,
    authorName: user.fullName || "SosoNet Member",
    body: sanitized,
  });

  return NextResponse.json({ comment }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-comment-patch:${clientId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const maybeReport = reportCommentSchema.safeParse(rawBody);
  if (maybeReport.success) {
    const cleanReason = sanitizeCommentText(maybeReport.data.reason) || "Inappropriate content";
    const outcome = await reportReelComment({
      reelId: maybeReport.data.reelId,
      commentId: maybeReport.data.commentId,
      reporterId: user.id,
      reason: cleanReason,
    });
    if (outcome === "not_found") {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }
    return NextResponse.json(
      { reported: true, alreadyReported: outcome === "already_reported" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = editCommentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid comment update payload." }, { status: 400 });
  }

  const sanitized = sanitizeCommentText(parsed.data.body);
  const mod = checkCommentModeration(sanitized);
  if (!mod.ok) {
    return NextResponse.json({ error: mod.reason }, { status: 400 });
  }

  const result = await editReelComment({
    reelId: parsed.data.reelId,
    commentId: parsed.data.commentId,
    userId: user.id,
    body: sanitized,
  });
  if (result.status === "not_found") {
    return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }
  if (result.status === "forbidden") {
    return NextResponse.json({ error: "You can only edit your own comments." }, { status: 403 });
  }
  if (result.status !== "updated") {
    return NextResponse.json({ error: "Unable to update comment." }, { status: 500 });
  }

  return NextResponse.json({ comment: result.comment }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const clientId = getClientIdentifier(request.headers);
  const limit = checkRateLimit(`reels-comment-del:${clientId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const reelId = request.nextUrl.searchParams.get("reelId") ?? "";
  const commentId = request.nextUrl.searchParams.get("commentId") ?? "";
  if (!reelIdSchema.safeParse(reelId).success || !commentId || commentId.length > 80) {
    return NextResponse.json({ error: "Invalid parameters." }, { status: 400 });
  }

  const result = await deleteReelComment({ reelId, commentId, userId: user.id });
  if (result === "not_found") {
    return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }
  if (result === "forbidden") {
    return NextResponse.json({ error: "You can only delete your own comments." }, { status: 403 });
  }

  return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
}
