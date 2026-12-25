import "server-only";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getUserBySessionToken } from "./store";
import type { UserRecord } from "./types";

export const USER_SESSION_COOKIE = "sosonet_user_session";
export const OAUTH_STATE_COOKIE = "sosonet_oauth_state";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function isHttpsRequest(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return request.nextUrl.protocol === "https:";
}

export function setSessionCookie(response: NextResponse, token: string, request: NextRequest): void {
  response.cookies.set(USER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(USER_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
  });
}

export async function getRequestUser(request: NextRequest): Promise<UserRecord | null> {
  const token = request.cookies.get(USER_SESSION_COOKIE)?.value;
  return getUserBySessionToken(token);
}

export async function getServerSessionUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(USER_SESSION_COOKIE)?.value;
  return getUserBySessionToken(token);
}

export function getSiteOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to request origin
    }
  }
  return request.nextUrl.origin;
}
