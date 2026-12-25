import { NextRequest, NextResponse } from "next/server";
import { generateOpaqueToken, generatePkcePair, signOAuthState } from "@/lib/auth/crypto";
import { getGoogleConfig } from "@/lib/auth/providers";
import { getSiteOrigin, isHttpsRequest, OAUTH_STATE_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const config = getGoogleConfig();
  if (!config) {
    const loginUrl = new URL("/account/login", getSiteOrigin(request));
    loginUrl.searchParams.set("error", "google_unconfigured");
    return NextResponse.redirect(loginUrl);
  }

  const redirectUri = `${getSiteOrigin(request)}/api/auth/google/callback`;
  const { verifier, challenge } = generatePkcePair();
  const nonce = generateOpaqueToken(16);
  const state = signOAuthState({ provider: "google", nonce, verifier });

  const authorizeUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizeUrl.searchParams.set("client_id", config.clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "openid email profile");
  authorizeUrl.searchParams.set("code_challenge", challenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 600,
  });
  return response;
}
