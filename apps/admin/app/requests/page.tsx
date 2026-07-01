const rows = [
  { id: "REQ-1001", status: "Pending", area: "Accra", waste: "Household", time: "10:00 AM" },
  { id: "REQ-1002", status: "Assigned", area: "Osu", waste: "Plastic", time: "12:00 PM" },
  { id: "REQ-1003", status: "Completed", area: "Madina", waste: "Organic", time: "2:00 PM" }
];

export default function RequestsPage() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold">Requests</h1>
          <p className="mt-2 text-stone-600">Filter, inspect, assign, and cancel pickup requests.</p>
        </div>
        <button className="rounded-md border border-stone-300 px-4 py-2 text-sm font-semibold">Export CSV</button>
      </div>
      <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-stone-100 text-stone-600">
            <tr>
              <th className="px-4 py-3">Request</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Area</th>
              <th className="px-4 py-3">Waste</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-stone-100">
                <td className="px-4 py-3 font-semibold">{row.id}</td>
                <td className="px-4 py-3">{row.status}</td>
                <td className="px-4 py-3">{row.area}</td>
                <td className="px-4 py-3">{row.waste}</td>
                <td className="px-4 py-3">{row.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
