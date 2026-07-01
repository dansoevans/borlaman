const collectors = [
  { name: "Ama Mensah", status: "Online", rating: "4.9", completed: 142 },
  { name: "Kojo Appiah", status: "Offline", rating: "4.6", completed: 88 },
  { name: "Esi Owusu", status: "On job", rating: "4.8", completed: 117 }
];

export default function CollectorsPage() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Collectors</h1>
        <p className="mt-2 text-stone-600">Approve collectors, monitor status, and review performance.</p>
      </div>
      <section className="grid gap-4 md:grid-cols-3">
        {collectors.map((collector) => (
          <article key={collector.name} className="rounded-lg border border-stone-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">{collector.name}</h2>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">{collector.status}</span>
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-stone-600">Rating</dt>
                <dd className="font-semibold">{collector.rating}</dd>
              </div>
              <div>
                <dt className="text-stone-600">Completed</dt>
                <dd className="font-semibold">{collector.completed}</dd>
              </div>
            </dl>
          </article>
        ))}
      </section>
    </main>
  );
}
