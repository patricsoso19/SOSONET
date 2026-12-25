import { NextRequest, NextResponse } from "next/server";
import { safeEqualString, verifyOAuthState } from "@/lib/auth/crypto";
import { buildAppleClientSecret, getAppleConfig } from "@/lib/auth/providers";
import {
  getSiteOrigin,
  isHttpsRequest,
  OAUTH_STATE_COOKIE,
  setSessionCookie,
} from "@/lib/auth/session";
import { createUserSession, upsertOAuthUser } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const origin = getSiteOrigin(request);
  const loginError = (code: string) => {
    const url = new URL("/account/login", origin);
    url.searchParams.set("error", code);
    const res = NextResponse.redirect(url, { status: 303 });
    res.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "none",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 0,
    });
    return res;
  };

  const config = getAppleConfig();
  if (!config) return loginError("apple_unconfigured");

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return loginError("apple_failed");
  }

  const code = String(formData.get("code") ?? "");
  const stateParam = String(formData.get("state") ?? "");
  const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const userJsonRaw = String(formData.get("user") ?? "");

  if (!code || !stateParam || !stateCookie || !safeEqualString(stateParam, stateCookie)) {
    return loginError("oauth_state_invalid");
  }

  const statePayload = verifyOAuthState(stateParam);
  if (!statePayload || statePayload.provider !== "apple") {
    return loginError("oauth_state_expired");
  }

  try {
    const redirectUri = `${origin}/api/auth/apple/callback`;
    const clientSecret = buildAppleClientSecret(config);
    const tokenRes = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }).toString(),
    });

    if (!tokenRes.ok) return loginError("apple_token_failed");
    const tokens = (await tokenRes.json()) as { id_token?: string };
    if (!tokens.id_token) return loginError("apple_token_failed");

    const claims = decodeJwtPayload(tokens.id_token);
    if (
      !claims ||
      claims.iss !== "https://appleid.apple.com" ||
      claims.aud !== config.clientId ||
      typeof claims.sub !== "string" ||
      typeof claims.exp !== "number" ||
      claims.exp * 1000 < Date.now()
    ) {
      return loginError("apple_token_invalid");
    }

    let fullName: string | null = null;
    if (userJsonRaw) {
      try {
        const parsedUser = JSON.parse(userJsonRaw) as {
          name?: { firstName?: string; lastName?: string };
        };
        const combined = [parsedUser.name?.firstName, parsedUser.name?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (combined) fullName = combined;
      } catch {
        // Apple only sends user JSON on the very first authorization
      }
    }

    const email = typeof claims.email === "string" ? claims.email : null;
    const emailVerified =
      claims.email_verified === true || claims.email_verified === "true";

    const user = await upsertOAuthUser({
      provider: "apple",
      providerAccountId: claims.sub,
      email,
      emailVerified,
      fullName,
    });

    const session = await createUserSession(user.id, request.headers.get("user-agent"));
    const response = NextResponse.redirect(new URL("/account", origin), { status: 303 });
    response.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "none",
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
    return loginError("apple_failed");
  }
}
