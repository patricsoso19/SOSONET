import { NextRequest, NextResponse } from "next/server";
import { listActiveProducts } from "@/lib/payments/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const rawType = request.nextUrl.searchParams.get("type");
  let type: "subscription" | "movie" | undefined;
  if (rawType === "subscription" || rawType === "movie") {
    type = rawType;
  } else if (rawType) {
    return NextResponse.json({ error: "Invalid product type." }, { status: 400 });
  }

  try {
    const products = await listActiveProducts(type);
    return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Payment products are temporarily unavailable." }, { status: 503 });
  }
}
