"use client";
import { useState } from "react";
export default function AdminPaymentsProducts() {
  const [type,setType]=useState<"subscription"|"movie">("subscription");
  const [key,setKey]=useState("");
  const [name,setName]=useState("");
  const [price,setPrice]=useState("");
  const [days,setDays]=useState("30");
  const [benefits,setBenefits]=useState("");
  const [permissions,setPermissions]=useState("{}");
  const [active,setActive]=useState(false);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      let accessPermissions: Record<string, unknown>;
      try { accessPermissions = JSON.parse(permissions) as Record<string, unknown>; }
      catch { throw new Error("Access permissions lazima ziwe JSON sahihi."); }
      const response=await fetch("/api/admin/payments/products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        product_type:type,product_key:key,display_name:name,price_tzs:Number(price),
        duration_days:type==="subscription"?Number(days):null,
        benefits:benefits.split("\n").map(x=>x.trim()).filter(Boolean),
        access_permissions:accessPermissions,active
      })});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Imeshindikana kuhifadhi.");
      setMessage("Bidhaa imehifadhiwa. Bei na muda vimewekwa kulingana na taarifa ulizoingiza.");
    } catch(error) { setMessage(error instanceof Error?error.message:"Imeshindikana kuhifadhi."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl px-4 py-8 text-white">
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400">SOSONET ADMIN</p>
    <h1 className="mt-2 text-2xl font-bold">Payment products</h1>
    <p className="mt-2 text-sm text-zinc-400">Weka bei na muda halisi ulioidhinishwa. Bidhaa mpya hazitaonekana kwa wateja hadi uziwashe.</p>
    <form onSubmit={save} className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-zinc-900 p-5">
      <label className="block text-sm">Aina ya bidhaa<select value={type} onChange={e=>setType(e.target.value as "subscription"|"movie")} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"><option value="subscription">Subscription package</option><option value="movie">Individual movie</option></select></label>
      <label className="block text-sm">Product key / Movie ID<input required value={key} onChange={e=>setKey(e.target.value)} maxLength={160} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"/></label>
      <label className="block text-sm">Jina linaloonekana<input required value={name} onChange={e=>setName(e.target.value)} maxLength={160} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"/></label>
      <label className="block text-sm">Bei (TZS)<input required type="number" min="1" step="1" value={price} onChange={e=>setPrice(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"/></label>
      {type==="subscription"?<label className="block text-sm">Muda (siku)<input required type="number" min="1" max="3650" value={days} onChange={e=>setDays(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"/></label>:null}
      {type==="subscription"?<label className="block text-sm">Faida za kifurushi (mstari mmoja kwa kila faida)<textarea value={benefits} onChange={e=>setBenefits(e.target.value)} rows={4} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3"/></label>:null}
      <label className="block text-sm">Access permissions (JSON)<textarea value={permissions} onChange={e=>setPermissions(e.target.value)} rows={4} className="mt-2 w-full rounded-lg border border-white/10 bg-black p-3 font-mono text-xs"/><span className="mt-1 block text-xs text-zinc-500">Mfano wa kuruhusu movie zote: {"{\"all_movies\":true}"}. Au movie maalum: {"{\"movie_keys\":[\"123\"]}"}.</span></label>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Washa na ionekane kwa wateja</label>
      <button disabled={busy} className="rounded-xl bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">{busy?"Inahifadhi...":"Hifadhi bidhaa"}</button>
      {message?<p role="status" className="text-sm text-zinc-300">{message}</p>:null}
    </form>
  </main>;
}
