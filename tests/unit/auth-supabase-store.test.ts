import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Hex } from "@/lib/auth/crypto";

vi.mock("server-only", () => ({}));

import {
  createEmailUser,
  getUserBySessionToken,
  isSupabaseAuthStorageConfigured,
  verifyPhoneOtp,
} from "@/lib/auth/supabase-store";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Supabase auth persistence adapter", () => {
  it("requires HTTPS Supabase URL and a server-only service-role key", () => {
    vi.stubEnv("SUPABASE_URL", "http://example.com");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-secret");
    expect(isSupabaseAuthStorageConfigured()).toBe(false);

    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    expect(isSupabaseAuthStorageConfigured()).toBe(true);
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
    expect(isSupabaseAuthStorageConfigured()).toBe(true);
  });

  it("persists email users and preferences through server-only PostgREST", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-secret");
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return jsonResponse([]);
    }));

    const user = await createEmailUser({
      fullName: "Test Member",
      email: "TEST@example.com",
      password: "Password123",
    });

    expect(user.email).toBe("test@example.com");
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toContain("/rest/v1/users");
    expect(calls[1]?.url).toContain("/rest/v1/user_preferences");
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers.apikey).toBe("server-secret");
    expect(headers.Authorization).toBe("Bearer server-secret");
    expect(JSON.stringify(calls)).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");
  });

  it("loads a durable session and maps related profile, preferences and library rows", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-secret");
    const phone = "+255712345678";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/sessions")) {
        return jsonResponse([{ user_id: "11111111-1111-4111-8111-111111111111" }]);
      }
      return jsonResponse([{
        id: "11111111-1111-4111-8111-111111111111",
        full_name: "Test Member",
        email: "test@example.com",
        email_verified: true,
        phone,
        phone_verified: true,
        password_hash: "scrypt:hash",
        avatar_url: null,
        created_at: "2027-01-01T00:00:00.000Z",
        updated_at: "2027-01-01T00:00:00.000Z",
        user_linked_providers: [{ provider: "google", provider_account_id: "google-1", email: "test@example.com", linked_at: "2027-01-01T00:00:00.000Z" }],
        user_preferences: [{ favorite_genres: [28], preferred_languages: ["sw"], preferred_categories: ["movies"] }],
        user_media_library: [{ bucket: "watchlist", media_type: "movie", media_id: 77, title: "Sample Film", poster_path: "/poster.jpg", backdrop_path: null, release_date: "2026-01-01", rating: 8.1, genre_ids: [28], href: "/movie/77", added_at: "2027-01-01T00:00:00.000Z", completed: false }],
        user_search_history: [{ query: "Sample", searched_at: "2027-01-01T00:00:00.000Z" }],
      }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = await getUserBySessionToken("opaque-session-token");

    expect(user).toMatchObject({
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Test Member",
      phone,
      preferences: { favoriteGenres: [28], preferredLanguages: ["sw"] },
      linkedProviders: [{ provider: "google", providerAccountId: "google-1" }],
    });
    expect(user?.watchlist[0]).toMatchObject({ id: 77, mediaType: "movie", title: "Sample Film" });
    expect(user?.searchHistory[0]?.query).toBe("Sample");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("verifies an OTP using a compare-and-set update and never stores the raw code", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-secret");
    const phone = "+255712345678";
    const code = "123456";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/phone_otps") && init?.method !== "PATCH") {
        return jsonResponse([{
          id: "22222222-2222-4222-8222-222222222222",
          phone,
          code_hash: sha256Hex(`${phone}:${code}`),
          full_name: "Test Member",
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          attempts: 0,
          verified: false,
          created_at: new Date().toISOString(),
        }]);
      }
      return jsonResponse([{ id: "22222222-2222-4222-8222-222222222222" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyPhoneOtp(phone, code);

    expect(result).toEqual({ ok: true, fullName: "Test Member" });
    const patchCall = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(patchCall).toBeDefined();
    expect(String(patchCall?.[1]?.body)).toContain('"verified":true');
    expect(String(patchCall?.[1]?.body)).not.toContain(code);
  });
});
