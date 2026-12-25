import { NextRequest, NextResponse } from "next/server";
import { safeEqualString, verifyOAuthState } from "@/lib/auth/crypto";
import { getGoogleConfig } from "@/lib/auth/providers";
import {
  getSiteOrigin,
  isHttpsRequest,
  OAUTH_STATE_COOKIE,
  setSessionCookie,
} from "@/lib/auth/session";
import { createUserSession, upsertOAuthUser } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = getSiteOrigin(request);
  const loginError = (code: string) => {
    const url = new URL("/account/login", origin);
    url.searchParams.set("error", code);
    const res = NextResponse.redirect(url);
    res.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
    return res;
  };

  const config = getGoogleConfig();
  if (!config) return loginError("google_unconfigured");

  const code = request.nextUrl.searchParams.get("code");
  const stateParam = request.nextUrl.searchParams.get("state");
  const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !stateParam || !stateCookie || !safeEqualString(stateParam, stateCookie)) {
    return loginError("oauth_state_invalid");
  }

  const statePayload = verifyOAuthState(stateParam);
  if (!statePayload || statePayload.provider !== "google" || typeof statePayload.verifier !== "string") {
    return loginError("oauth_state_expired");
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: statePayload.verifier,
      }).toString(),
    });

    if (!tokenRes.ok) return loginError("google_token_failed");
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return loginError("google_token_failed");

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) return loginError("google_profile_failed");

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub) return loginError("google_profile_failed");

    const user = await upsertOAuthUser({
      provider: "google",
      providerAccountId: profile.sub,
      email: profile.email ?? null,
      emailVerified: Boolean(profile.email_verified),
      fullName: profile.name ?? null,
      avatarUrl: profile.picture ?? null,
    });

    const session = await createUserSession(user.id, request.headers.get("user-agent"));
    const response = NextResponse.redirect(new URL("/account", origin));
    response.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
    setSessionCookie(response, session.token, request);
    return response;
  } catch (err) {
    if (err instanceof Error && err.message === "EMAIL_LINK_REQUIRED") {
      return loginError("email_already_registered");
    }
    return loginError("google_failed");
  }
}
