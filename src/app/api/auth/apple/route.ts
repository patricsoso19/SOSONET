import { NextRequest, NextResponse } from "next/server";
import { generateOpaqueToken, signOAuthState } from "@/lib/auth/crypto";
import { getAppleConfig } from "@/lib/auth/providers";
import { getSiteOrigin, isHttpsRequest, OAUTH_STATE_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const config = getAppleConfig();
  if (!config) {
    const loginUrl = new URL("/account/login", getSiteOrigin(request));
    loginUrl.searchParams.set("error", "apple_unconfigured");
    return NextResponse.redirect(loginUrl);
  }

  const redirectUri = `${getSiteOrigin(request)}/api/auth/apple/callback`;
  const nonce = generateOpaqueToken(16);
  const state = signOAuthState({ provider: "apple", nonce });

  const authorizeUrl = new URL("https://appleid.apple.com/auth/authorize");
  authorizeUrl.searchParams.set("client_id", config.clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("response_mode", "form_post");
  authorizeUrl.searchParams.set("scope", "name email");
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "none",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 600,
  });
  return response;
}
