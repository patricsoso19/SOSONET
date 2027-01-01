"use client";

import { useEffect, useMemo, useState } from "react";

type Product = {
  id: string; product_type: "subscription" | "movie"; product_key: string;
  display_name: string; price_tzs: number; duration_days: number | null;
  benefits: string[];
};
type PaymentState = "idle" | "processing" | "waiting" | "succeeded" | "failed";
type EntitlementHistory = { subscriptions: Array<{id:string;ends_at:string;payment_products?:{display_name?:string}}>; movies: Array<{id:string;movie_key:string;purchased_at:string;payment_products?:{display_name?:string}}> };
const money = (amount: number) => new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 0 }).format(amount);
export default function PaymentCenter() {
  const [products, setProducts] = useState<Product[]>([]);
  const [phone, setPhone] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [reference, setReference] = useState("");
  const [state, setState] = useState<PaymentState>("idle");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<EntitlementHistory | null>(null);
  const [movieKey, setMovieKey] = useState<string | null>(null);
  useEffect(() => { setMovieKey(new URLSearchParams(window.location.search).get("movie")); }, []);
  const subscriptions = useMemo(() => products.filter(p => p.product_type === "subscription"), [products]);
  const movies = useMemo(() => products.filter(p => p.product_type === "movie" && (!movieKey || p.product_key === movieKey)), [products, movieKey]);

  useEffect(() => {
    let active = true;
    fetch("/api/payments/entitlements", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(data => { if (active && data) setHistory(data); }).catch(() => {});
    fetch("/api/payments/products", { cache: "no-store" }).then(r => r.json()).then(data => {
      if (active) setProducts(Array.isArray(data.products) ? data.products : []);
    }).catch(() => { if (active) setMessage("Imeshindikana kupakia vifurushi kwa sasa."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!reference || state !== "waiting") return;
    let active = true;
    let polls = 0;
    const poll = async () => {
      try {
        const response = await fetch("/api/payments/status", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference, refresh: polls >= 3 }),
        });
        polls += 1;
        const data = await response.json();
        if (!active) return;
        if (data.status === "succeeded") { setState("succeeded"); setMessage("Malipo yamefanikiwa. Unaruhusiwa kutumia bidhaa uliyonunua."); fetch("/api/payments/entitlements", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(history => { if (history) setHistory(history); }).catch(() => {}); }
        else if (data.status === "failed" || data.status === "expired") { setState("failed"); setMessage("Malipo hayakukamilika. Unaweza kujaribu tena."); }
      } catch { /* Retry on the next interval; never infer payment success in the browser. */ }
    };
    void poll();
    const timer = window.setInterval(poll, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [reference, state]);

  async function pay(product: Product) {
    setSelected(product); setState("processing"); setMessage("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuanzisha malipo.");
      setReference(data.reference); setState("waiting");
      setMessage("Ombi limepokelewa. Angalia simu yako na uthibitishe kwa PIN kwenye menyu salama ya mtandao wako. Ikiwa prompt haijafika, mfumo utaendelea kuthibitisha hali ya muamala.");
    } catch (error) {
      setState("failed"); setMessage(error instanceof Error ? error.message : "Jaribu tena.");
    }
  }

  return <main className="mx-auto w-full max-w-5xl px-4 py-8 text-white">
    <header className="mb-7">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400">SOSONET PAYMENTS</p>
      <h1 className="mt-2 text-3xl font-bold">Nunua na uanze kutazama</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">Lipa kwa Mobile Money. PIN yako inaingizwa kwenye simu kupitia mtandao wako, si kwenye SosoNet.</p>
    </header>
    <section className="mb-8 rounded-2xl border border-white/10 bg-zinc-900 p-4">
      <label className="mb-2 block text-sm font-medium" htmlFor="payment-phone">Namba ya simu ya Mobile Money</label>
      <input id="payment-phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0712 345 678" inputMode="tel" autoComplete="tel" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-white outline-none focus:border-red-500" />
    </section>
    {loading ? <p className="text-zinc-400">Inapakia vifurushi...</p> : null}
    <section className="mb-10">
      <h2 className="mb-4 text-xl font-bold">1. Subscription Packages</h2>
      {subscriptions.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{subscriptions.map(p => <article key={p.id} className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
        <h3 className="text-lg font-semibold">{p.display_name}</h3>
        <p className="mt-2 text-2xl font-bold">TSh {money(p.price_tzs)}</p>
        <p className="mt-1 text-xs text-zinc-400">{p.duration_days} days</p>
        {p.benefits?.length ? <ul className="my-4 list-inside list-disc text-sm text-zinc-300">{p.benefits.map((b,i) => <li key={i}>{b}</li>)}</ul> : null}
        <button disabled={state === "processing" || !phone.trim()} onClick={() => void pay(p)} className="mt-3 w-full rounded-xl bg-red-600 px-4 py-3 font-semibold hover:bg-red-500 disabled:opacity-40">PAY NOW</button>
      </article>)}</div> : <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-400">Hakuna kifurushi kilichowekwa na admin kwa sasa.</p>}
    </section>
    <section>
      <h2 className="mb-4 text-xl font-bold">2. Buy Individual Movies</h2>
      {movies.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{movies.map(p => <article key={p.id} className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
        <h3 className="font-semibold">{p.display_name}</h3><p className="mt-2 text-2xl font-bold">TSh {money(p.price_tzs)}</p>
        <button disabled={state === "processing" || !phone.trim()} onClick={() => void pay(p)} className="mt-4 w-full rounded-xl bg-red-600 px-4 py-3 font-semibold hover:bg-red-500 disabled:opacity-40">PAY NOW</button>
      </article>)}</div> : <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-400">Hakuna movie yenye bei iliyowekwa. Bei za movie huwekwa na admin mmoja mmoja.</p>}
    </section>
    {history && (history.subscriptions.length > 0 || history.movies.length > 0) ? <section className="mt-10 rounded-2xl border border-white/10 bg-zinc-900 p-5">
      <h2 className="text-lg font-bold">My purchases</h2>
      {history.subscriptions.length ? <div className="mt-4"><h3 className="text-sm font-semibold text-zinc-300">Active subscriptions</h3><ul className="mt-2 space-y-2 text-sm">{history.subscriptions.map(item => <li key={item.id} className="flex justify-between gap-3"><span>{item.payment_products?.display_name ?? "Subscription"}</span><span className="text-zinc-400">Until {new Date(item.ends_at).toLocaleDateString()}</span></li>)}</ul></div> : null}
      {history.movies.length ? <div className="mt-4"><h3 className="text-sm font-semibold text-zinc-300">Purchased movies</h3><ul className="mt-2 space-y-2 text-sm">{history.movies.map(item => <li key={item.id}>{item.payment_products?.display_name ?? item.movie_key}</li>)}</ul></div> : null}
    </section> : null}
    {state !== "idle" ? <section aria-live="polite" className="mt-8 rounded-2xl border border-white/10 bg-zinc-900 p-5">
      <p className="font-semibold">{state === "processing" ? "Inaanzisha malipo..." : state === "waiting" ? "Subiri uthibitisho wa malipo" : state === "succeeded" ? "Malipo yamefanikiwa" : "Malipo hayajakamilika"}</p>
      <p className="mt-2 text-sm text-zinc-300">{message}</p>
      {state === "waiting" ? <p className="mt-2 text-xs text-zinc-500">Usifunge ukurasa. Tunakagua hali ya malipo kwa usalama.</p> : null}
      {state === "failed" && selected ? <button onClick={() => void pay(selected)} className="mt-4 rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold">Jaribu tena</button> : null}
      {state === "succeeded" ? <a href="/account" className="mt-4 inline-block rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold">Endelea</a> : null}
    </section> : null}
  </main>;
}
