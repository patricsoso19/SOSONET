import "server-only";
import { randomUUID } from "node:crypto";

type Row = Record<string, unknown>;
function config() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("PAYMENTS_DATABASE_NOT_CONFIGURED");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") throw new Error("PAYMENTS_DATABASE_URL_INVALID");
  return { url: parsed.toString().replace(/\/$/, ""), key };
}
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const c = config();
  const response = await fetch(`${c.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: c.key,
      Authorization: `Bearer ${c.key}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`PAYMENTS_DATABASE_HTTP_${response.status}: ${body.slice(0, 240)}`);
  return (body ? JSON.parse(body) : null) as T;
}
const json = (value: unknown) => JSON.stringify(value);
export interface PaymentProduct {
  id: string; product_type: "subscription" | "movie"; product_key: string;
  display_name: string; price_tzs: number; duration_days: number | null;
  benefits: unknown[]; access_permissions: Record<string, unknown>; active: boolean;
}
export interface PaymentTransaction {
  id: string; reference: string; user_id: string; product_id: string;
  product_type: "subscription" | "movie"; product_key: string; amount_tzs: number;
  currency: "TZS"; phone_e164: string; provider_payment_id: string | null;
  duration_days: number | null; benefits: unknown[]; access_permissions: Record<string, unknown>;
  provider_status: string; state: string;
}
export async function listActiveProducts(type?: "subscription" | "movie"): Promise<PaymentProduct[]> {
  const q = new URLSearchParams({ select: "*", active: "eq.true", order: "product_type.asc,price_tzs.asc" });
  if (type) q.set("product_type", `eq.${type}`);
  return request(`payment_products?${q}`);
}
export async function getActiveProduct(id: string): Promise<PaymentProduct | null> {
  const q = new URLSearchParams({ select: "*", id: `eq.${id}`, active: "eq.true", limit: "1" });
  const rows = await request<PaymentProduct[]>(`payment_products?${q}`);
  return rows[0] ?? null;
}
export async function getActiveMovieProduct(movieKey: string): Promise<PaymentProduct | null> {
  const q = new URLSearchParams({ select: "*", product_type: "eq.movie", product_key: `eq.${movieKey}`, active: "eq.true", limit: "1" });
  const rows = await request<PaymentProduct[]>(`payment_products?${q}`);
  return rows[0] ?? null;
}
export async function createPaymentTransaction(input: {
  reference: string; user_id: string; product: PaymentProduct; phone_e164: string;
}): Promise<PaymentTransaction> {
  const rows = await request<PaymentTransaction[]>("payment_transactions", {
    method: "POST", headers: { Prefer: "return=representation" },
    body: json({
      reference: input.reference, user_id: input.user_id, product_id: input.product.id,
      product_type: input.product.product_type, product_key: input.product.product_key,
      amount_tzs: input.product.price_tzs, currency: "TZS", phone_e164: input.phone_e164,
      duration_days: input.product.duration_days, benefits: input.product.benefits,
      access_permissions: input.product.access_permissions,
      provider: "sonicpesa", provider_status: "created", state: "pending",
    }),
  });
  if (!rows[0]) throw new Error("PAYMENT_TRANSACTION_CREATE_FAILED");
  return rows[0];
}
export async function getPaymentByReference(reference: string): Promise<PaymentTransaction | null> {
  const q = new URLSearchParams({ select: "*", reference: `eq.${reference}`, limit: "1" });
  const rows = await request<PaymentTransaction[]>(`payment_transactions?${q}`);
  return rows[0] ?? null;
}
export async function updatePaymentStatus(reference: string, status: string, detail?: string | null): Promise<void> {
  const q = new URLSearchParams({ reference: `eq.${reference}`, state: "eq.pending" });
  const normalizedStatus = status === "cancelled" ? "expired" : status;
  const terminal = normalizedStatus === "failed" ? "failed" : normalizedStatus === "expired" ? "expired" : "pending";
  await request(`payment_transactions?${q}`, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: json({ provider_status: normalizedStatus, state: terminal, ...(detail ? { failure_detail: detail.slice(0, 300) } : {}), updated_at: new Date().toISOString() }),
  });
}
export async function recordWebhookEvent(input: {
  id: string; event: string; reference: string; payloadSha256: string;
}): Promise<boolean> {
  const rows = await request<Row[]>("sonicpesa_webhook_events?on_conflict=event_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: json({ event_id: input.id, event_type: input.event, payment_reference: input.reference, payload_sha256: input.payloadSha256 }),
  });
  if (rows.length > 0) return true;
  const q = new URLSearchParams({ select: "processed_at,payload_sha256", event_id: `eq.${input.id}`, limit: "1" });
  const existing = await request<{ processed_at: string | null; payload_sha256: string }[]>(`sonicpesa_webhook_events?${q}`);
  // Only the exact same unprocessed event can retry after a transient failure.
  return existing.length > 0 && !existing[0]?.processed_at && existing[0]?.payload_sha256 === input.payloadSha256;
}
export async function markWebhookProcessed(eventId: string): Promise<void> {
  const q = new URLSearchParams({ event_id: `eq.${eventId}` });
  await request(`sonicpesa_webhook_events?${q}`, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: json({ processed_at: new Date().toISOString() }),
  });
}
export async function grantPaidEntitlement(input: {
  reference: string; providerPaymentId: string | null; amountTzs: number; currency: string; phoneE164: string;
}): Promise<string> {
  return request("rpc/sosonet_grant_paid_entitlement", {
    method: "POST",
    body: json({
      p_reference: input.reference, p_provider_payment_id: input.providerPaymentId,
      p_amount_tzs: input.amountTzs, p_currency: input.currency, p_phone_e164: input.phoneE164,
    }),
  });
}
export async function listUserEntitlements(userId: string): Promise<{ subscriptions: Row[]; movies: Row[] }> {
  const [subscriptions, movies] = await Promise.all([
    request<Row[]>(`user_subscriptions?select=*,payment_products(display_name,product_key)&user_id=eq.${encodeURIComponent(userId)}&status=eq.active&ends_at=gt.${encodeURIComponent(new Date().toISOString())}&order=ends_at.desc`),
    request<Row[]>(`user_movie_purchases?select=*,payment_products(display_name)&user_id=eq.${encodeURIComponent(userId)}&order=purchased_at.desc`),
  ]);
  return { subscriptions, movies };
}

export async function upsertPaymentProduct(input: {
  product_type: "subscription" | "movie"; product_key: string; display_name: string;
  price_tzs: number; duration_days: number | null; benefits: unknown[];
  access_permissions: Record<string, unknown>; active: boolean;
}): Promise<PaymentProduct> {
  const rows = await request<PaymentProduct[]>("payment_products?on_conflict=product_type,product_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: json(input),
  });
  if (!rows[0]) throw new Error("PAYMENT_PRODUCT_SAVE_FAILED");
  return rows[0];
}

export async function userAlreadyOwnsMovie(userId: string, movieKey: string): Promise<boolean> {
  const q = new URLSearchParams({ select: "id", user_id: `eq.${userId}`, movie_key: `eq.${movieKey}`, limit: "1" });
  const rows = await request<{ id: string }[]>(`user_movie_purchases?${q}`);
  return rows.length > 0;
}

export async function userHasMovieAccess(userId: string, movieKey: string): Promise<boolean> {
  if (await userAlreadyOwnsMovie(userId, movieKey)) return true;
  const now = new Date().toISOString();
  const q = new URLSearchParams({
    select: "access_permissions",
    user_id: `eq.${userId}`,
    status: "eq.active",
    ends_at: `gt.${now}`,
  });
  const subscriptions = await request<{ access_permissions?: Record<string, unknown> }[]>(`user_subscriptions?${q}`);
  return subscriptions.some(({ access_permissions: permissions = {} }) => {
    const keys = Array.isArray(permissions.movie_keys) ? permissions.movie_keys : [];
    return permissions.all_movies === true || permissions.all_content === true || keys.includes(movieKey);
  });
}

export async function resolvePaymentOwnerId(identityHashes: string[]): Promise<string> {
  const hashes = [...new Set(identityHashes)].filter(hash => /^[a-f0-9]{64}$/.test(hash));
  if (hashes.length === 0) throw new Error("PAYMENT_IDENTITY_NOT_VERIFIED");
  const readOwners = async () => {
    const q = new URLSearchParams({ select: "payment_user_id", identity_hash: `in.(${hashes.join(",")})` });
    const rows = await request<{ payment_user_id: string }[]>(`payment_user_identities?${q}`);
    return [...new Set(rows.map(row => row.payment_user_id))];
  };
  const before = await readOwners();
  if (before.length > 1) throw new Error("PAYMENT_IDENTITY_CONFLICT");
  const proposedOwner = before[0] ?? randomUUID();
  await request("payment_user_identities?on_conflict=identity_hash", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: json(hashes.map(identity_hash => ({ identity_hash, payment_user_id: proposedOwner }))),
  });
  const after = await readOwners();
  if (after.length !== 1) throw new Error("PAYMENT_IDENTITY_CONFLICT");
  return after[0]!;
}
