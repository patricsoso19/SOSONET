import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  PhoneOtpRecord,
  SessionRecord,
  UserMediaEntry,
  UserPreferences,
  UserRecord,
  UsersDatabaseFile,
  VerificationTokenRecord,
} from "./types";
import { generateOpaqueToken, hashPassword, sha256Hex } from "./crypto";
import * as supabaseAuthStore from "./supabase-store";

const EMPTY_DB: UsersDatabaseFile = {
  version: 1,
  users: [],
  sessions: [],
  verificationTokens: [],
  phoneOtps: [],
};

function getDbPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-users.json");
}

async function readDb(): Promise<UsersDatabaseFile> {
  try {
    const raw = await readFile(getDbPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<UsersDatabaseFile>;
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      verificationTokens: Array.isArray(parsed.verificationTokens) ? parsed.verificationTokens : [],
      phoneOtps: Array.isArray(parsed.phoneOtps) ? parsed.phoneOtps : [],
    };
  } catch {
    return { ...EMPTY_DB, users: [], sessions: [], verificationTokens: [], phoneOtps: [] };
  }
}

async function writeDb(db: UsersDatabaseFile): Promise<void> {
  const now = Date.now();
  // Prune expired ephemeral records on write
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.verificationTokens = db.verificationTokens.filter((t) => !t.used && t.expiresAt > now);
  db.phoneOtps = db.phoneOtps.filter((o) => !o.verified && o.expiresAt > now);

  const filePath = getDbPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(db, null, 2), "utf8");
  await rename(tempPath, filePath);
}

// Simple in-process write mutex to prevent race conditions during concurrent auth requests
let writeLock: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeLock.then(fn, fn);
  writeLock = run.catch(() => {});
  return run;
}

async function localfindUserById(userId: string): Promise<UserRecord | null> {
  const db = await readDb();
  return db.users.find((u) => u.id === userId) ?? null;
}

async function localfindUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const db = await readDb();
  return db.users.find((u) => u.email?.toLowerCase() === normalized) ?? null;
}

async function localfindUserByPhone(phone: string): Promise<UserRecord | null> {
  const db = await readDb();
  return db.users.find((u) => u.phone === phone && u.phoneVerified) ?? null;
}

async function localcreateEmailUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<UserRecord> {
  return withWriteLock(async () => {
    const db = await readDb();
    const normalizedEmail = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email?.toLowerCase() === normalizedEmail)) {
      throw new Error("EMAIL_EXISTS");
    }

    const now = new Date().toISOString();
    const user: UserRecord = {
      id: randomUUID(),
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      emailVerified: false,
      phone: null,
      phoneVerified: false,
      passwordHash: hashPassword(input.password),
      avatarUrl: null,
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
    db.users.push(user);
    await writeDb(db);
    return user;
  });
}

/**
 * Finds or creates a user strictly by verified OAuth provider ID.
 * Does NOT auto-merge with an existing email/password account solely because emails match.
 */
async function localupsertOAuthUser(input: {
  provider: "google" | "apple";
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
  avatarUrl?: string | null;
}): Promise<UserRecord> {
  return withWriteLock(async () => {
    const db = await readDb();
    const existing = db.users.find((u) =>
      u.linkedProviders.some(
        (lp) =>
          lp.provider === input.provider && lp.providerAccountId === input.providerAccountId,
      ),
    );

    const now = new Date().toISOString();
    if (existing) {
      if (input.fullName && !existing.fullName) existing.fullName = input.fullName;
      if (input.avatarUrl && !existing.avatarUrl) existing.avatarUrl = input.avatarUrl;
      existing.updatedAt = now;
      await writeDb(db);
      return existing;
    }

    const normalizedEmail = input.email?.trim().toLowerCase() ?? null;
    const emailConflict =
      normalizedEmail !== null &&
      db.users.some((u) => u.email?.toLowerCase() === normalizedEmail);
    if (emailConflict) {
      throw new Error("EMAIL_LINK_REQUIRED");
    }

    const user: UserRecord = {
      id: randomUUID(),
      fullName: input.fullName?.trim() || "SosoNet Member",
      email: normalizedEmail,
      emailVerified: Boolean(normalizedEmail && input.emailVerified),
      phone: null,
      phoneVerified: false,
      passwordHash: null,
      avatarUrl: input.avatarUrl ?? null,
      linkedProviders: [
        {
          provider: input.provider,
          providerAccountId: input.providerAccountId,
          email: normalizedEmail,
          linkedAt: now,
        },
      ],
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

    db.users.push(user);
    await writeDb(db);
    return user;
  });
}

async function localupsertVerifiedPhoneUser(input: {
  phone: string;
  fullName?: string | null;
}): Promise<UserRecord> {
  return withWriteLock(async () => {
    const db = await readDb();
    const existing = db.users.find((u) => u.phone === input.phone && u.phoneVerified);
    const now = new Date().toISOString();
    if (existing) {
      existing.updatedAt = now;
      await writeDb(db);
      return existing;
    }

    const user: UserRecord = {
      id: randomUUID(),
      fullName: input.fullName?.trim() || "SosoNet Member",
      email: null,
      emailVerified: false,
      phone: input.phone,
      phoneVerified: true,
      passwordHash: null,
      avatarUrl: null,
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
    db.users.push(user);
    await writeDb(db);
    return user;
  });
}

async function localcreateUserSession(
  userId: string,
  userAgent: string | null = null,
  ttlMs = 30 * 24 * 60 * 60 * 1000,
): Promise<{ token: string; expiresAt: number }> {
  return withWriteLock(async () => {
    const db = await readDb();
    const token = generateOpaqueToken(32);
    const expiresAt = Date.now() + ttlMs;
    const record: SessionRecord = {
      tokenHash: sha256Hex(token),
      userId,
      expiresAt,
      createdAt: new Date().toISOString(),
      userAgent: userAgent ? userAgent.slice(0, 240) : null,
    };
    db.sessions.push(record);
    await writeDb(db);
    return { token, expiresAt };
  });
}

async function localgetUserBySessionToken(token: string | undefined): Promise<UserRecord | null> {
  if (!token) return null;
  const db = await readDb();
  const hash = sha256Hex(token);
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === hash && s.expiresAt > now);
  if (!session) return null;
  return db.users.find((u) => u.id === session.userId) ?? null;
}

async function localdeleteSessionToken(token: string | undefined): Promise<void> {
  if (!token) return;
  await withWriteLock(async () => {
    const db = await readDb();
    const hash = sha256Hex(token);
    db.sessions = db.sessions.filter((s) => s.tokenHash !== hash);
    await writeDb(db);
  });
}

async function localcreateVerificationToken(
  userId: string,
  purpose: "email_verify" | "password_reset",
  ttlMs: number,
): Promise<string> {
  return withWriteLock(async () => {
    const db = await readDb();
    const token = generateOpaqueToken(32);
    const record: VerificationTokenRecord = {
      tokenHash: sha256Hex(token),
      userId,
      purpose,
      expiresAt: Date.now() + ttlMs,
      used: false,
      createdAt: new Date().toISOString(),
    };
    // Invalidate prior unused tokens for the same user & purpose
    db.verificationTokens = db.verificationTokens.filter(
      (t) => !(t.userId === userId && t.purpose === purpose),
    );
    db.verificationTokens.push(record);
    await writeDb(db);
    return token;
  });
}

async function localconsumeEmailVerificationToken(rawToken: string): Promise<UserRecord | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const hash = sha256Hex(rawToken);
    const now = Date.now();
    const rec = db.verificationTokens.find(
      (t) => t.tokenHash === hash && t.purpose === "email_verify" && !t.used && t.expiresAt > now,
    );
    if (!rec) return null;
    rec.used = true;
    const user = db.users.find((u) => u.id === rec.userId);
    if (!user) return null;
    user.emailVerified = true;
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user;
  });
}

async function localconsumePasswordResetToken(
  rawToken: string,
  newPassword: string,
): Promise<UserRecord | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const hash = sha256Hex(rawToken);
    const now = Date.now();
    const rec = db.verificationTokens.find(
      (t) => t.tokenHash === hash && t.purpose === "password_reset" && !t.used && t.expiresAt > now,
    );
    if (!rec) return null;
    rec.used = true;
    const user = db.users.find((u) => u.id === rec.userId);
    if (!user) return null;
    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();
    // Revoke all existing sessions on password reset
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    await writeDb(db);
    return user;
  });
}

async function localsavePhoneOtp(input: {
  phone: string;
  code: string;
  fullName: string | null;
  ttlMs?: number;
}): Promise<PhoneOtpRecord> {
  return withWriteLock(async () => {
    const db = await readDb();
    db.phoneOtps = db.phoneOtps.filter((o) => o.phone !== input.phone);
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
    db.phoneOtps.push(record);
    await writeDb(db);
    return record;
  });
}

async function localverifyPhoneOtp(
  phone: string,
  code: string,
): Promise<{ ok: true; fullName: string | null } | { ok: false; reason: string }> {
  return withWriteLock(async () => {
    const db = await readDb();
    const record = db.phoneOtps.find((o) => o.phone === phone && !o.verified);
    if (!record) return { ok: false, reason: "No active verification code found. Request a new code." };
    if (record.expiresAt <= Date.now()) {
      record.verified = true;
      await writeDb(db);
      return { ok: false, reason: "Verification code expired. Please request a new code." };
    }
    if (record.attempts >= 5) {
      record.verified = true;
      await writeDb(db);
      return { ok: false, reason: "Too many incorrect attempts. Request a new code." };
    }

    const expected = sha256Hex(`${phone}:${code}`);
    if (expected !== record.codeHash) {
      record.attempts += 1;
      await writeDb(db);
      return { ok: false, reason: "Incorrect verification code." };
    }

    record.verified = true;
    await writeDb(db);
    return { ok: true, fullName: record.fullName };
  });
}

async function localupdateUserProfile(
  userId: string,
  patch: { fullName?: string; avatarUrl?: string | null },
): Promise<UserRecord | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    if (patch.fullName !== undefined) user.fullName = patch.fullName.trim();
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user;
  });
}

async function localupdateUserPreferences(
  userId: string,
  preferences: UserPreferences,
): Promise<UserRecord | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    user.preferences = preferences;
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user;
  });
}

async function localupdateUserPassword(
  userId: string,
  newPassword: string,
): Promise<UserRecord | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user;
  });
}

async function localtoggleUserLibraryBucket(
  userId: string,
  bucket: "watchlist" | "favorites",
  entry: UserMediaEntry,
): Promise<UserMediaEntry[] | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const exists = user[bucket].some(
      (i) => i.mediaType === entry.mediaType && i.id === entry.id,
    );
    user[bucket] = exists
      ? user[bucket].filter((i) => !(i.mediaType === entry.mediaType && i.id === entry.id))
      : [{ ...entry, addedAt: Date.now() }, ...user[bucket]].slice(0, 200);
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user[bucket];
  });
}

async function localrecordUserHistory(
  userId: string,
  entry: UserMediaEntry,
): Promise<UserMediaEntry[] | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const prev = user.history.find(
      (i) => i.mediaType === entry.mediaType && i.id === entry.id,
    );
    const merged: UserMediaEntry = {
      ...prev,
      ...entry,
      addedAt: Date.now(),
      completed:
        entry.completed ??
        ((entry.progressPercent ?? prev?.progressPercent ?? 0) >= 95 ? true : prev?.completed),
    };
    user.history = [
      merged,
      ...user.history.filter((i) => !(i.mediaType === entry.mediaType && i.id === entry.id)),
    ].slice(0, 100);
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return user.history;
  });
}

async function localremoveUserBucketItem(
  userId: string,
  bucket: "watchlist" | "favorites" | "history",
  mediaType: "movie" | "tv",
  id: number,
): Promise<boolean> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return false;
    user[bucket] = user[bucket].filter((i) => !(i.mediaType === mediaType && i.id === id));
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return true;
  });
}

async function localclearUserBucket(
  userId: string,
  bucket: "watchlist" | "favorites" | "history",
): Promise<boolean> {
  return withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return false;
    user[bucket] = [];
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
    return true;
  });
}

async function localrecordUserSearchQuery(userId: string, query: string): Promise<void> {
  const clean = query.trim();
  if (clean.length < 2) return;
  await withWriteLock(async () => {
    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.searchHistory = [
      { query: clean, searchedAt: Date.now() },
      ...user.searchHistory.filter((s) => s.query.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 30);
    user.updatedAt = new Date().toISOString();
    await writeDb(db);
  });
}

async function localdeleteUserAccount(userId: string): Promise<boolean> {
  return withWriteLock(async () => {
    const db = await readDb();
    const before = db.users.length;
    db.users = db.users.filter((u) => u.id !== userId);
    if (db.users.length === before) return false;
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    db.verificationTokens = db.verificationTokens.filter((t) => t.userId !== userId);
    await writeDb(db);
    return true;
  });
}


/**
 * Supabase PostgREST is used for durable account data when server-side
 * credentials are configured. Atomic local JSON remains the local-dev fallback.
 */
export async function findUserById(userId: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.findUserById(userId) : localFindUserById(userId);
}
export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.findUserByEmail(email) : localFindUserByEmail(email);
}
export async function findUserByPhone(phone: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.findUserByPhone(phone) : localFindUserByPhone(phone);
}
export async function createEmailUser(input: { fullName: string; email: string; password: string }): Promise<UserRecord> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.createEmailUser(input) : localCreateEmailUser(input);
}
export async function upsertOAuthUser(input: {
  provider: "google" | "apple"; providerAccountId: string; email: string | null;
  emailVerified: boolean; fullName: string | null; avatarUrl?: string | null;
}): Promise<UserRecord> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.upsertOAuthUser(input) : localUpsertOAuthUser(input);
}
export async function upsertVerifiedPhoneUser(input: { phone: string; fullName?: string | null }): Promise<UserRecord> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.upsertVerifiedPhoneUser(input) : localUpsertVerifiedPhoneUser(input);
}
export async function createUserSession(userId: string, userAgent: string | null = null, ttlMs = 30 * 24 * 60 * 60 * 1000): Promise<{ token: string; expiresAt: number }> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.createUserSession(userId, userAgent, ttlMs) : localCreateUserSession(userId, userAgent, ttlMs);
}
export async function getUserBySessionToken(token: string | undefined): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.getUserBySessionToken(token) : localGetUserBySessionToken(token);
}
export async function deleteSessionToken(token: string | undefined): Promise<void> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.deleteSessionToken(token) : localDeleteSessionToken(token);
}
export async function createVerificationToken(userId: string, purpose: "email_verify" | "password_reset", ttlMs: number): Promise<string> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.createVerificationToken(userId, purpose, ttlMs) : localCreateVerificationToken(userId, purpose, ttlMs);
}
export async function consumeEmailVerificationToken(rawToken: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.consumeEmailVerificationToken(rawToken) : localConsumeEmailVerificationToken(rawToken);
}
export async function consumePasswordResetToken(rawToken: string, newPassword: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.consumePasswordResetToken(rawToken, newPassword) : localConsumePasswordResetToken(rawToken, newPassword);
}
export async function savePhoneOtp(input: { phone: string; code: string; fullName: string | null; ttlMs?: number }): Promise<PhoneOtpRecord> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.savePhoneOtp(input) : localSavePhoneOtp(input);
}
export async function verifyPhoneOtp(phone: string, code: string): Promise<{ ok: true; fullName: string | null } | { ok: false; reason: string }> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.verifyPhoneOtp(phone, code) : localVerifyPhoneOtp(phone, code);
}
export async function updateUserProfile(userId: string, patch: { fullName?: string; avatarUrl?: string | null }): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.updateUserProfile(userId, patch) : localUpdateUserProfile(userId, patch);
}
export async function updateUserPreferences(userId: string, preferences: UserPreferences): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.updateUserPreferences(userId, preferences) : localUpdateUserPreferences(userId, preferences);
}
export async function updateUserPassword(userId: string, newPassword: string): Promise<UserRecord | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.updateUserPassword(userId, newPassword) : localUpdateUserPassword(userId, newPassword);
}
export async function toggleUserLibraryBucket(userId: string, bucket: "watchlist" | "favorites", entry: UserMediaEntry): Promise<UserMediaEntry[] | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.toggleUserLibraryBucket(userId, bucket, entry) : localToggleUserLibraryBucket(userId, bucket, entry);
}
export async function recordUserHistory(userId: string, entry: UserMediaEntry): Promise<UserMediaEntry[] | null> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.recordUserHistory(userId, entry) : localRecordUserHistory(userId, entry);
}
export async function removeUserBucketItem(userId: string, bucket: "watchlist" | "favorites" | "history", mediaType: "movie" | "tv", id: number): Promise<boolean> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.removeUserBucketItem(userId, bucket, mediaType, id) : localRemoveUserBucketItem(userId, bucket, mediaType, id);
}
export async function clearUserBucket(userId: string, bucket: "watchlist" | "favorites" | "history"): Promise<boolean> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.clearUserBucket(userId, bucket) : localClearUserBucket(userId, bucket);
}
export async function recordUserSearchQuery(userId: string, query: string): Promise<void> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.recordUserSearchQuery(userId, query) : localRecordUserSearchQuery(userId, query);
}
export async function deleteUserAccount(userId: string): Promise<boolean> {
  return supabaseAuthStore.isSupabaseAuthStorageConfigured() ? supabaseAuthStore.deleteUserAccount(userId) : localDeleteUserAccount(userId);
}
