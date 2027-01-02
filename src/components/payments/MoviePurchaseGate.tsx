import Link from "next/link";
import type { ReactNode } from "react";
import { getServerSessionUser } from "@/lib/auth/session";
import { getActiveMovieProduct, listActiveProducts, userHasMovieAccess } from "@/lib/payments/supabase";
import { resolvePaymentUserId } from "@/lib/payments/identity";

export async function MoviePurchaseGate({ movieKey, children }: { movieKey: string; children: ReactNode }) {
  if (!process.env.SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return <>{children}</>;

  let product: Awaited<ReturnType<typeof getActiveMovieProduct>> = null;
  let subscriptionProducts: Awaited<ReturnType<typeof listActiveProducts>> = [];
  let databaseError: Error | null = null;
  try {
    [product, subscriptionProducts] = await Promise.all([
      getActiveMovieProduct(movieKey),
      listActiveProducts("subscription"),
    ]);
  } catch (error) {
    databaseError = error instanceof Error ? error : new Error("PAYMENTS_DATABASE_UNAVAILABLE");
  }

  if (databaseError) {
    // Before payment migrations are applied, preserve the legacy movie pages.
    if (databaseError.message.includes("PAYMENTS_DATABASE_HTTP_404") || databaseError.message.includes("PGRST205")) {
      return <>{children}</>;
    }
    return <section className="rounded-2xl border border-amber-500/30 bg-zinc-950 p-5 text-sm text-zinc-300">Movie access could not be verified right now. Please try again later.</section>;
  }

  const subscriptionGate = subscriptionProducts.some(packageProduct => {
    const permissions = packageProduct.access_permissions ?? {};
    const movieKeys = Array.isArray(permissions.movie_keys) ? permissions.movie_keys : [];
    return permissions.all_movies === true || permissions.all_content === true || movieKeys.includes(movieKey);
  });

  const user = await getServerSessionUser();
  let hasAccess = false;
  if (user?.id) {
    try {
      const paymentUserId = await resolvePaymentUserId(user);
      hasAccess = await userHasMovieAccess(paymentUserId, movieKey);
    } catch {
      // Unverified identities do not receive paid access.
    }
  }

  if (hasAccess || (!product && !subscriptionGate)) return <>{children}</>;
  return <section className="rounded-2xl border border-red-500/30 bg-zinc-950 p-6 text-white">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-400">SOSONET PREMIUM ACCESS</p>
    <h2 className="mt-2 text-xl font-bold">Access required</h2>
    <p className="mt-2 text-sm text-zinc-300">
      {product
        ? `Buy this movie individually for TSh ${new Intl.NumberFormat("en-TZ").format(product.price_tzs)}, or choose an eligible subscription package.`
        : "An active subscription package is required to watch this movie."}
    </p>
    <Link href={`/account/payments${product ? `?movie=${encodeURIComponent(movieKey)}` : ""}`} className="mt-4 inline-flex rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold hover:bg-red-500">
      {product ? "Buy movie or subscribe" : "View subscription packages"}
    </Link>
    {!user ? <p className="mt-3 text-xs text-zinc-500">Sign in is required before checkout.</p> : null}
  </section>;
}
