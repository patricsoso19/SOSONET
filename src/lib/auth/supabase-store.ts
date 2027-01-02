import "server-only";

import { randomUUID } from "node:crypto";
import type {
  PhoneOtpRecord,
  UserMediaEntry,
  UserPreferences,
  UserRecord,
} from "./types";
import { generateOpaqueToken, hashPassword, sha256Hex } from "./crypto";

type DbRow = Record<string, unknown>;
type AuthBucket = "watchlist" | "favorites" | "history";
type Provider = "google" | "apple";

const USER_SELECT =
  "*,user_linked_providers(*),user_preferences(*),user_media_library(*),user_search_history(*)";

interface SupabaseConfig {
  url: string;
  key: string;
}

class SupabaseAuthStoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SupabaseAuthStoreError";
  }
}

function getConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;

  try {
    const parsed = new URL(url);
    const localHost = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !localHost) return null;
    return { url: parsed.toString().replace(/\/$/, ""), key };
  } catch {
    return null;
  }
}

export function isSupabaseAuthStorageConfigured(): boolean {
  return getConfig() !== null;
}

async function tableRequest(
  table: string,
  params: URLSearchParams,
  init: RequestInit = {},
): Promise<DbRow[]> {
  const config = getConfig();
  if (!config) throw new Error("SUPABASE_AUTH_STORAGE_NOT_CONFIGURED");

  const query = params.toString();
  const response = await fetch(
    `${config.url}/rest/v1/${table}${query ? `?${query}` : ""}`,
    {
      ...init,
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      cache: "no-store",
    },
  );

  const raw = await response.text().catch(() => "");
  if (!response.ok) {
    throw new SupabaseAuthStoreError(
      `SUPABASE_AUTH_${table.toUpperCase()}_HTTP_${response.status}`,
      response.status,
    );
  }
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? (parsed as DbRow[]) : [];
}

function paramsOf(values: Record<string, string>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) params.set(key, value);
  return params;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function asIso(value: unknown): string {
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return value;
  return new Date().toISOString();
}

function asTimestamp(value: unknown): number {
  const parsed = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function relationOne(value: unknown): DbRow | null {
  if (Array.isArray(value)) return (value[0] as DbRow | undefined) ?? null;
  return value && typeof value === "object" ? (value as DbRow) : null;
}

function mapMediaEntry(row: DbRow): UserMediaEntry {
  const entry: UserMediaEntry = {
    id: asNumber(row.media_id),
    mediaType: row.media_type === "tv" ? "tv" : "movie",
    title: asString(row.title),
    posterPath: asNullableString(row.poster_path),
    backdropPath: asNullableString(row.backdrop_path),
    releaseDate: asNullableString(row.release_date),
    rating: asNumber(row.rating),
    genreIds: Array.isArray(row.genre_ids)
      ? row.genre_ids.map((id) => asNumber(id)).filter((id) => id > 0)
      : [],
    addedAt: asTimestamp(row.added_at),
  };

  const href = asNullableString(row.href);
  if (href) entry.href = href;
  if (row.progress_percent !== null && row.progress_percent !== undefined) {
    entry.progressPercent = asNumber(row.progress_percent);
  }
  if (typeof row.completed === "boolean") entry.completed = row.completed;
  if (row.last_position_seconds !== null && row.last_position_seconds !== undefined) {
    entry.lastPositionSeconds = asNumber(row.last_position_seconds);
  }
  if (row.duration_seconds !== null && row.duration_seconds !== undefined) {
    entry.durationSeconds = asNumber(row.duration_seconds);
  }
  return entry;
}

function mapUserRow(row: DbRow): UserRecord {
  const providers = Array.isArray(row.user_linked_providers)
    ? row.user_linked_providers
    : [];
  const mediaRows = Array.isArray(row.user_media_library)
    ? row.user_media_library
    : [];
  const searchRows = Array.isArray(row.user_search_history)
    ? row.user_search_history
    : [];
  const preferences = relationOne(row.user_preferences);

  const entries = mediaRows.map((item) => mapMediaEntry(item as DbRow));
  const mediaFor = (bucket: AuthBucket) =>
    entries
      .filter((entry, index) => {
        const source = mediaRows[index] as DbRow;
        return source.bucket === bucket;
      })
      .sort((a, b) => b.addedAt - a.addedAt);

  const userPreferences: UserPreferences = {
    favoriteGenres: Array.isArray(preferences?.favorite_genres)
      ? preferences.favorite_genres.map((id) => asNumber(id)).filter((id) => id > 0)
      : [],
    preferredLanguages: Array.isArray(preferences?.preferred_languages)
      ? preferences.preferred_languages.map(asString).filter(Boolean)
      : ["en"],
    preferredCategories: Array.isArray(preferences?.preferred_categories)
      ? preferences.preferred_categories.map(asString).filter(Boolean) as UserPreferences["preferredCategories"]
      : ["movies", "series"],
  };

  return {
    id: asString(row.id),
    fullName: asString(row.full_name),
    email: asNullableString(row.email),
    emailVerified: row.email_verified === true,
    phone: asNullableString(row.phone),
    phoneVerified: row.phone_verified === true,
    passwordHash: asNullableString(row.password_hash),
    avatarUrl: asNullableString(row.avatar_url),
    linkedProviders: providers.map((provider) => {
      const value = provider as DbRow;
      return {
        provider: value.provider === "apple" ? "apple" : "google",
        providerAccountId: asString(value.provider_account_id),
        email: asNullableString(value.email),
        linkedAt: asIso(value.linked_at),
      };
    }),
    watchlist: mediaFor("watchlist"),
    favorites: mediaFor("favorites"),
    history: mediaFor("history"),
    searchHistory: searchRows
      .map((item) => item as DbRow)
      .sort((a, b) => asTimestamp(b.searched_at) - asTimestamp(a.searched_at))
      .slice(0, 30)
      .map((item) => ({
        query: asString(item.query),
        searchedAt: asTimestamp(item.searched_at),
      })),
    preferences: userPreferences,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
  };
}

async function selectUser(filter: Record<string, string>): Promise<UserRecord | null> {
  const rows = await tableRequest(
    "users",
    paramsOf({ select: USER_SELECT, ...filter, limit: "1" }),
  );
  return rows[0] ? mapUserRow(rows[0]) : null;
}

async function insertUser(input: {
  id?: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  passwordHash: string | null;
  avatarUrl: string | null;
}): Promise<UserRecord> {
  const now = new Date().toISOString();
  const fullName = input.fullName.trim().slice(0, 120);
  if (fullName.length < 2) throw new Error("INVALID_FULL_NAME");
  const row = {
    id: input.id ?? randomUUID(),
    full_name: fullName,
    email: input.email,
    email_verified: input.emailVerified,
    phone: input.phone,
    phone_verified: input.phoneVerified,
    password_hash: input.passwordHash,
    avatar_url: input.avatarUrl,
    created_at: now,
    updated_at: now,
  };

  try {
    await tableRequest(
      "users",
      paramsOf({ select: "id" }),
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(row),
      },
    );
  } catch (error) {
    if (error instanceof SupabaseAuthStoreError && error.status === 409) {
      throw new Error(input.email ? "EMAIL_EXISTS" : "PHONE_EXISTS");
    }
    throw error;
  }

  await savePreferences(row.id, {
    favoriteGenres: [],
    preferredLanguages: ["en"],
    preferredCategories: ["movies", "series"],
  }).catch(() => undefined);

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    emailVerified: row.email_verified,
    phone: row.phone,
    phoneVerified: row.phone_verified,
    passwordHash: row.password_hash,
    avatarUrl: row.avatar_url,
    linkedProviders: [],
    watchlist: [],
    favorites: [],
    history: [],
    searchHistory: [],
    preferences: {
      favoriteGenres: [],
      preferredLanguages: ["en"],
      preferredCategories: ["movies", "series"],
    },
    createdAt: now,
    updatedAt: now,
  };
}

async function savePreferences(userId: string, preferences: UserPreferences): Promise<void> {
  await tableRequest(
    "user_preferences",
    paramsOf({ on_conflict: "user_id" }),
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        user_id: userId,
        favorite_genres: preferences.favoriteGenres,
        preferred_languages: preferences.preferredLanguages,
        preferred_categories: preferences.preferredCategories,
        updated_at: new Date().toISOString(),
      }),
    },
  );
}

async function deleteUserRow(userId: string): Promise<void> {
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
}

function mediaRow(
  userId: string,
  bucket: AuthBucket,
  entry: UserMediaEntry,
): DbRow {
  return {
    user_id: userId,
    bucket,
    media_type: entry.mediaType,
    media_id: entry.id,
    title: entry.title,
    poster_path: entry.posterPath,
    backdrop_path: entry.backdropPath,
    release_date: entry.releaseDate,
    rating: entry.rating,
    genre_ids: entry.genreIds,
    href: entry.href ?? null,
    progress_percent: entry.progressPercent ?? null,
    completed: entry.completed ?? false,
    last_position_seconds: entry.lastPositionSeconds == null ? null : Math.floor(entry.lastPositionSeconds),
    duration_seconds: entry.durationSeconds == null ? null : Math.floor(entry.durationSeconds),
    added_at: new Date(entry.addedAt || Date.now()).toISOString(),
  };
}

export async function findUserById(userId: string): Promise<UserRecord | null> {
  return selectUser({ id: `eq.${userId}` });
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  return selectUser({ email: `eq.${email.trim().toLowerCase()}` });
}

export async function findUserByPhone(phone: string): Promise<UserRecord | null> {
  return selectUser({
    phone: `eq.${phone}`,
    phone_verified: "eq.true",
  });
}

export async function createEmailUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<UserRecord> {
  return insertUser({
    fullName: input.fullName,
    email: input.email.trim().toLowerCase(),
    emailVerified: false,
    phone: null,
    phoneVerified: false,
    passwordHash: hashPassword(input.password),
    avatarUrl: null,
  });
}

export async function upsertOAuthUser(input: {
  provider: Provider;
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
  avatarUrl?: string | null;
}): Promise<UserRecord> {
  const providerFilter = paramsOf({
    select: "user_id",
    provider: `eq.${input.provider}`,
    provider_account_id: `eq.${input.providerAccountId}`,
    limit: "1",
  });
  const linked = await tableRequest("user_linked_providers", providerFilter);
  if (linked[0]) {
    const existing = await findUserById(asString(linked[0].user_id));
    if (!existing) throw new Error("OAUTH_USER_NOT_FOUND");
    const patch: { fullName?: string; avatarUrl?: string | null } = {};
    if (input.fullName && !existing.fullName) patch.fullName = input.fullName;
    if (input.avatarUrl && !existing.avatarUrl) patch.avatarUrl = input.avatarUrl;
    if (Object.keys(patch).length) {
      return (await updateUserProfile(existing.id, patch)) ?? existing;
    }
    return existing;
  }

  const normalizedEmail = input.email?.trim().toLowerCase() ?? null;
  if (normalizedEmail && (await findUserByEmail(normalizedEmail))) {
    throw new Error("EMAIL_LINK_REQUIRED");
  }

  const user = await insertUser({
    fullName: input.fullName?.trim() || "SosoNet Member",
    email: normalizedEmail,
    emailVerified: Boolean(normalizedEmail && input.emailVerified),
    phone: null,
    phoneVerified: false,
    passwordHash: null,
    avatarUrl: input.avatarUrl ?? null,
  });

  try {
    await tableRequest(
      "user_linked_providers",
      paramsOf({ select: "id" }),
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: user.id,
          provider: input.provider,
          provider_account_id: input.providerAccountId,
          email: normalizedEmail,
          linked_at: new Date().toISOString(),
        }),
      },
    );
  } catch (error) {
    const raced = await tableRequest("user_linked_providers", providerFilter).catch(() => []);
    if (raced[0]) {
      await deleteUserRow(user.id).catch(() => undefined);
      const existing = await findUserById(asString(raced[0].user_id));
      if (existing) return existing;
    }
    await deleteUserRow(user.id).catch(() => undefined);
    throw error;
  }

  return (await findUserById(user.id)) ?? user;
}

export async function upsertVerifiedPhoneUser(input: {
  phone: string;
  fullName?: string | null;
}): Promise<UserRecord> {
  const existing = await findUserByPhone(input.phone);
  if (existing) {
    await tableRequest(
      "users",
      paramsOf({ id: `eq.${existing.id}` }),
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ updated_at: new Date().toISOString() }),
      },
    );
    return (await findUserById(existing.id)) ?? existing;
  }

  try {
    return await insertUser({
      fullName: input.fullName?.trim() || "SosoNet Member",
      email: null,
      emailVerified: false,
      phone: input.phone,
      phoneVerified: true,
      passwordHash: null,
      avatarUrl: null,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PHONE_EXISTS") {
      const raced = await findUserByPhone(input.phone);
      if (raced) return raced;
    }
    throw error;
  }
}

export async function createUserSession(
  userId: string,
  userAgent: string | null = null,
  ttlMs = 30 * 24 * 60 * 60 * 1000,
): Promise<{ token: string; expiresAt: number }> {
  const token = generateOpaqueToken(32);
  const expiresAt = Date.now() + ttlMs;
  await tableRequest(
    "sessions",
    paramsOf({ select: "token_hash" }),
    {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        token_hash: sha256Hex(token),
        user_id: userId,
        expires_at: new Date(expiresAt).toISOString(),
        user_agent: userAgent ? userAgent.slice(0, 240) : null,
        created_at: new Date().toISOString(),
      }),
    },
  );
  return { token, expiresAt };
}

export async function getUserBySessionToken(
  token: string | undefined,
): Promise<UserRecord | null> {
  if (!token) return null;
  const rows = await tableRequest(
    "sessions",
    paramsOf({
      select: "user_id",
      token_hash: `eq.${sha256Hex(token)}`,
      expires_at: `gt.${new Date().toISOString()}`,
      limit: "1",
    }),
  );
  const userId = asString(rows[0]?.user_id);
  return userId ? findUserById(userId) : null;
}

export async function deleteSessionToken(token: string | undefined): Promise<void> {
  if (!token) return;
  await tableRequest(
    "sessions",
    paramsOf({ token_hash: `eq.${sha256Hex(token)}` }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
}

export async function createVerificationToken(
  userId: string,
  purpose: "email_verify" | "password_reset",
  ttlMs: number,
): Promise<string> {
  const token = generateOpaqueToken(32);
  const hash = sha256Hex(token);
  await tableRequest(
    "verification_tokens",
    paramsOf({
      user_id: `eq.${userId}`,
      purpose: `eq.${purpose}`,
      used: "eq.false",
    }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  await tableRequest(
    "verification_tokens",
    paramsOf({ select: "token_hash" }),
    {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        token_hash: hash,
        user_id: userId,
        purpose,
        expires_at: new Date(Date.now() + ttlMs).toISOString(),
        used: false,
        created_at: new Date().toISOString(),
      }),
    },
  );
  return token;
}

export async function consumeEmailVerificationToken(
  rawToken: string,
): Promise<UserRecord | null> {
  const rows = await tableRequest(
    "verification_tokens",
    paramsOf({
      select: "user_id",
      token_hash: `eq.${sha256Hex(rawToken)}`,
      purpose: "eq.email_verify",
      used: "eq.false",
      expires_at: `gt.${new Date().toISOString()}`,
    }),
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ used: true }),
    },
  );
  const userId = asString(rows[0]?.user_id);
  if (!userId) return null;
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        email_verified: true,
        updated_at: new Date().toISOString(),
      }),
    },
  );
  return findUserById(userId);
}

export async function consumePasswordResetToken(
  rawToken: string,
  newPassword: string,
): Promise<UserRecord | null> {
  const rows = await tableRequest(
    "verification_tokens",
    paramsOf({
      select: "user_id",
      token_hash: `eq.${sha256Hex(rawToken)}`,
      purpose: "eq.password_reset",
      used: "eq.false",
      expires_at: `gt.${new Date().toISOString()}`,
    }),
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ used: true }),
    },
  );
  const userId = asString(rows[0]?.user_id);
  if (!userId) return null;
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        password_hash: hashPassword(newPassword),
        updated_at: new Date().toISOString(),
      }),
    },
  );
  await tableRequest(
    "sessions",
    paramsOf({ user_id: `eq.${userId}` }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  return findUserById(userId);
}

export async function savePhoneOtp(input: {
  phone: string;
  code: string;
  fullName: string | null;
  ttlMs?: number;
}): Promise<PhoneOtpRecord> {
  await tableRequest(
    "phone_otps",
    paramsOf({ phone: `eq.${input.phone}`, verified: "eq.false" }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );

  const record: PhoneOtpRecord = {
    id: randomUUID(),
    phone: input.phone,
    codeHash: sha256Hex(`${input.phone}:${input.code}`),
    fullName: input.fullName,
    expiresAt: Date.now() + (input.ttlMs ?? 10 * 60 * 1000),
    attempts: 0,
    verified: false,
    createdAt: new Date().toISOString(),
  };

  await tableRequest(
    "phone_otps",
    paramsOf({ select: "id" }),
    {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        id: record.id,
        phone: record.phone,
        code_hash: record.codeHash,
        full_name: record.fullName,
        expires_at: new Date(record.expiresAt).toISOString(),
        attempts: 0,
        verified: false,
        created_at: record.createdAt,
      }),
    },
  );
  return record;
}

export async function verifyPhoneOtp(
  phone: string,
  code: string,
): Promise<{ ok: true; fullName: string | null } | { ok: false; reason: string }> {
  const rows = await tableRequest(
    "phone_otps",
    paramsOf({
      select: "*",
      phone: `eq.${phone}`,
      verified: "eq.false",
      order: "created_at.desc",
      limit: "1",
    }),
  );
  const row = rows[0];
  if (!row) {
    return { ok: false, reason: "No active verification code found. Request a new code." };
  }

  const attempts = asNumber(row.attempts);
  const patch = async (body: DbRow) =>
    tableRequest(
      "phone_otps",
      paramsOf({
        id: `eq.${asString(row.id)}`,
        verified: "eq.false",
        attempts: `eq.${attempts}`,
      }),
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(body),
      },
    );

  if (asTimestamp(row.expires_at) <= Date.now()) {
    await patch({ verified: true });
    return { ok: false, reason: "Verification code expired. Please request a new code." };
  }
  if (attempts >= 5) {
    await patch({ verified: true });
    return { ok: false, reason: "Too many incorrect attempts. Request a new code." };
  }

  const expected = sha256Hex(`${phone}:${code}`);
  if (expected !== asString(row.code_hash)) {
    const updated = await patch({ attempts: attempts + 1 });
    if (!updated.length) {
      return { ok: false, reason: "Verification code changed. Request a new code." };
    }
    return { ok: false, reason: "Incorrect verification code." };
  }

  const updated = await patch({ verified: true });
  if (!updated.length) {
    return { ok: false, reason: "Verification code changed. Request a new code." };
  }
  return { ok: true, fullName: asNullableString(row.full_name) };
}

export async function updateUserProfile(
  userId: string,
  patch: { fullName?: string; avatarUrl?: string | null },
): Promise<UserRecord | null> {
  const body: DbRow = { updated_at: new Date().toISOString() };
  if (patch.fullName !== undefined) body.full_name = patch.fullName.trim();
  if (patch.avatarUrl !== undefined) body.avatar_url = patch.avatarUrl;
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(body),
    },
  );
  return findUserById(userId);
}

export async function updateUserPreferences(
  userId: string,
  preferences: UserPreferences,
): Promise<UserRecord | null> {
  if (!(await findUserById(userId))) return null;
  await savePreferences(userId, preferences);
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ updated_at: new Date().toISOString() }),
    },
  );
  return findUserById(userId);
}

export async function updateUserPassword(
  userId: string,
  newPassword: string,
): Promise<UserRecord | null> {
  await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}` }),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        password_hash: hashPassword(newPassword),
        updated_at: new Date().toISOString(),
      }),
    },
  );
  return findUserById(userId);
}

export async function toggleUserLibraryBucket(
  userId: string,
  bucket: Exclude<AuthBucket, "history">,
  entry: UserMediaEntry,
): Promise<UserMediaEntry[] | null> {
  const user = await findUserById(userId);
  if (!user) return null;

  const filters = {
    user_id: `eq.${userId}`,
    bucket: `eq.${bucket}`,
    media_type: `eq.${entry.mediaType}`,
    media_id: `eq.${entry.id}`,
  };
  const existing = await tableRequest(
    "user_media_library",
    paramsOf({ select: "media_id", ...filters, limit: "1" }),
  );

  if (existing.length) {
    await tableRequest(
      "user_media_library",
      paramsOf(filters),
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
  } else {
    await tableRequest(
      "user_media_library",
      paramsOf({ on_conflict: "user_id,bucket,media_type,media_id" }),
      {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(mediaRow(userId, bucket, { ...entry, addedAt: Date.now() })),
      },
    );
  }

  const updated = await findUserById(userId);
  return updated ? updated[bucket] : null;
}

export async function recordUserHistory(
  userId: string,
  entry: UserMediaEntry,
): Promise<UserMediaEntry[] | null> {
  const user = await findUserById(userId);
  if (!user) return null;

  const previous = user.history.find(
    (item) => item.mediaType === entry.mediaType && item.id === entry.id,
  );
  const merged: UserMediaEntry = {
    ...previous,
    ...entry,
    addedAt: Date.now(),
    completed:
      entry.completed ??
      ((entry.progressPercent ?? previous?.progressPercent ?? 0) >= 95
        ? true
        : previous?.completed),
  };

  await tableRequest(
    "user_media_library",
    paramsOf({ on_conflict: "user_id,bucket,media_type,media_id" }),
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(mediaRow(userId, "history", merged)),
    },
  );

  const rows = await tableRequest(
    "user_media_library",
    paramsOf({
      select: "media_id,media_type,added_at",
      user_id: `eq.${userId}`,
      bucket: "eq.history",
      order: "added_at.desc",
    }),
  );
  const excess = rows.slice(100);
  for (const row of excess) {
    await tableRequest(
      "user_media_library",
      paramsOf({
        user_id: `eq.${userId}`,
        bucket: "eq.history",
        media_type: `eq.${asString(row.media_type)}`,
        media_id: `eq.${asString(row.media_id)}`,
      }),
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
  }

  return (await findUserById(userId))?.history ?? null;
}

export async function removeUserBucketItem(
  userId: string,
  bucket: AuthBucket,
  mediaType: "movie" | "tv",
  id: number,
): Promise<boolean> {
  if (!(await findUserById(userId))) return false;
  await tableRequest(
    "user_media_library",
    paramsOf({
      user_id: `eq.${userId}`,
      bucket: `eq.${bucket}`,
      media_type: `eq.${mediaType}`,
      media_id: `eq.${id}`,
    }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  return true;
}

export async function clearUserBucket(
  userId: string,
  bucket: AuthBucket,
): Promise<boolean> {
  if (!(await findUserById(userId))) return false;
  await tableRequest(
    "user_media_library",
    paramsOf({ user_id: `eq.${userId}`, bucket: `eq.${bucket}` }),
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  return true;
}

export async function recordUserSearchQuery(userId: string, query: string): Promise<void> {
  const clean = query.trim().slice(0, 120);
  if (clean.length < 2 || !(await findUserById(userId))) return;

  const existing = await tableRequest(
    "user_search_history",
    paramsOf({ select: "id,query", user_id: `eq.${userId}` }),
  );
  const duplicateIds = existing
    .filter((row) => asString(row.query).toLowerCase() === clean.toLowerCase())
    .map((row) => asString(row.id))
    .filter(Boolean);

  for (const id of duplicateIds) {
    await tableRequest(
      "user_search_history",
      paramsOf({ id: `eq.${id}` }),
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
  }

  await tableRequest(
    "user_search_history",
    paramsOf({ select: "id" }),
    {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: userId,
        query: clean,
        searched_at: new Date().toISOString(),
      }),
    },
  );

  const all = await tableRequest(
    "user_search_history",
    paramsOf({
      select: "id",
      user_id: `eq.${userId}`,
      order: "searched_at.desc",
    }),
  );
  for (const row of all.slice(30)) {
    await tableRequest(
      "user_search_history",
      paramsOf({ id: `eq.${asString(row.id)}` }),
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
  }
}

export async function deleteUserAccount(userId: string): Promise<boolean> {
  const user = await findUserById(userId);
  if (!user) return false;

  if (user.phone) {
    await tableRequest(
      "phone_otps",
      paramsOf({ phone: `eq.${user.phone}` }),
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
  }

  const deleted = await tableRequest(
    "users",
    paramsOf({ id: `eq.${userId}`, select: "id" }),
    { method: "DELETE", headers: { Prefer: "return=representation" } },
  );
  return deleted.length > 0;
}
