export default function TranslatedMoviesLoading() {
  return (
    <section aria-label="Inapakia Movies za Kutafsiriwa" className="space-y-6 animate-pulse">
      <div className="space-y-2"><div className="h-7 w-64 rounded-lg bg-surface-elevated" /><div className="h-4 w-36 rounded bg-surface-elevated" /></div>
      <div className="flex gap-2 overflow-hidden">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-9 w-24 shrink-0 rounded-full bg-surface-elevated" />)}</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">{Array.from({ length: 14 }, (_, index) => <div key={index} className="space-y-2"><div className="aspect-[2/3] rounded-xl bg-surface-elevated" /><div className="h-4 rounded bg-surface-elevated" /></div>)}</div>
    </section>
  );
}
