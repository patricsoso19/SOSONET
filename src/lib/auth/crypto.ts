import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST }).toString("hex");
  return `scrypt:${SCRYPT_COST}:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 4 || parts[0] !== "scrypt") return false;
  const cost = Number.parseInt(parts[1] ?? "", 10);
  const salt = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(cost) || !salt || !expectedHex) return false;

  try {
    const derived = scryptSync(password, salt, SCRYPT_KEYLEN, { N: cost });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateSixDigitOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function safeEqualString(a: string, b: string): boolean {
  const da = sha256Hex(a);
  const db = sha256Hex(b);
  return timingSafeEqual(Buffer.from(da, "hex"), Buffer.from(db, "hex"));
}

export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function getAuthSecret(): string {
  const explicit = process.env.AUTH_SECRET?.trim() || process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  // Ephemeral fallback strictly prevents hardcoded secrets while keeping local dev functional.
  // Production deployments MUST configure AUTH_SECRET in environment variables.
  const globalStore = globalThis as { __sosonetEphemeralAuthSecret?: string };
  if (!globalStore.__sosonetEphemeralAuthSecret) {
    globalStore.__sosonetEphemeralAuthSecret = randomBytes(32).toString("hex");
  }
  return globalStore.__sosonetEphemeralAuthSecret;
}

export function signOAuthState(payload: Record<string, string>): string {
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64url");
  const sig = createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyOAuthState(
  token: string | undefined,
  maxAgeMs = 10 * 60 * 1000,
): Record<string, unknown> | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expected = createHmac("sha256", getAuthSecret()).update(parts[0]).digest("base64url");
  if (!safeEqualString(parts[1], expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    const iat = typeof parsed.iat === "number" ? parsed.iat : 0;
    if (Date.now() - iat > maxAgeMs) return null;
    return parsed;
  } catch {
    return null;
  }
}
