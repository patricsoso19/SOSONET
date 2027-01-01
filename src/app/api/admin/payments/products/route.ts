import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/catalog/auth";
import { upsertPaymentProduct } from "@/lib/payments/supabase";
export const dynamic = "force-dynamic";
const schema = z.object({
  product_type: z.enum(["subscription", "movie"]),
  product_key: z.string().trim().min(1).max(160),
  display_name: z.string().trim().min(1).max(160),
  price_tzs: z.number().int().positive().max(100_000_000),
  duration_days: z.number().int().positive().max(3650).nullable(),
  benefits: z.array(z.string().max(300)).max(30).default([]),
  access_permissions: z.record(z.string(), z.unknown()).default({}),
  active: z.boolean().default(false),
}).refine(v => v.product_type === "subscription" ? v.duration_days !== null : v.duration_days === null);
export async function POST(request: NextRequest) {
  if (!isAdminRequestAuthenticated(request)) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid product configuration. Subscriptions require a duration; movies must not have one." }, { status: 400 });
  try {
    const product = await upsertPaymentProduct(parsed.data);
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: "Could not save payment product." }, { status: 503 });
  }
}
