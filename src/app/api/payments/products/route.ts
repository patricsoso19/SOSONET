import { NextRequest, NextResponse } from "next/server";
import { listActiveProducts } from "@/lib/payments/supabase";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const type = request.nextUrl.searchParams.get("type");
    if (type && type !== "subscription" && type !== "movie") return NextResponse.json({ error: "Invalid product type." }, { status: 400 });
    const products = await listActiveProducts(type ?? undefined);
    return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Payment products are temporarily unavailable." }, { status: 503 });
  }
}
