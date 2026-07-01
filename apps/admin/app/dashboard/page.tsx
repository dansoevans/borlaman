import { KpiCard } from "../../components/KpiCard";
import { BarChart3, ClipboardList, Star, Truck } from "lucide-react";

const requestsByDay = [
  { day: "Mon", count: 18 },
  { day: "Tue", count: 24 },
  { day: "Wed", count: 31 },
  { day: "Thu", count: 21 },
  { day: "Fri", count: 35 },
  { day: "Sat", count: 28 },
  { day: "Sun", count: 16 }
];

export default function DashboardPage() {
  const max = Math.max(...requestsByDay.map((item) => item.count));

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="mt-2 text-stone-600">Monitor Borlaman requests, revenue, collectors, and service quality.</p>
      </div>

      <section className="grid gap-4 md:grid-cols-4">
        <KpiCard label="Requests today" value="42" icon={ClipboardList} />
        <KpiCard label="Revenue this month" value="GHS 12,450" icon={BarChart3} />
        <KpiCard label="Collectors online" value="8" icon={Truck} />
        <KpiCard label="Average rating" value="4.7" icon={Star} />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold">Requests this week</h2>
          <div className="mt-6 flex h-56 items-end gap-4">
            {requestsByDay.map((item) => (
              <div key={item.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="w-full rounded-t-md bg-emerald-600" style={{ height: `${(item.count / max) * 100}%` }} />
                <span className="text-xs text-stone-600">{item.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold">Recent requests</h2>
          <div className="mt-4 divide-y divide-stone-100">
            {["Pending pickup in Accra", "Completed pickup in Osu", "Collector assigned in Madina"].map((item) => (
              <div key={item} className="py-3 text-sm text-stone-700">{item}</div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
