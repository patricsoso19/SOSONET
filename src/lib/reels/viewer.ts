import "server-only";

import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

const REELS_VIEWER_COOKIE = "sosonet_reels_viewer";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getReelsViewerContext(
  request: NextRequest,
  authenticatedUserId: string | null,
): { viewerId: string; cookieValue: string | null } {
  if (authenticatedUserId) {
    return { viewerId: authenticatedUserId, cookieValue: null };
  }

  const existing = request.cookies.get(REELS_VIEWER_COOKIE)?.value;
  if (existing && UUID_PATTERN.test(existing)) {
    return { viewerId: `guest:${existing}`, cookieValue: null };
  }

  const cookieValue = randomUUID();
  return { viewerId: `guest:${cookieValue}`, cookieValue };
}

export function setReelsViewerCookie(response: NextResponse, cookieValue: string | null): void {
  if (!cookieValue) return;
  response.cookies.set(REELS_VIEWER_COOKIE, cookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/reels",
    maxAge: 60 * 60 * 24 * 365,
  });
}
