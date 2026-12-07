"use client";

import { Download, Search, Truck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { PickupDrawer } from "../../../components/PickupDrawer";
import { Avatar, Button, Card, EmptyState, Input, PageHeader, Segmented, Select, Skeleton, StatusBadge, Table, Td, Th } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchCollectors, fetchPeople, fetchRequests, inGroup, type CollectorRow, type Person, type RequestRow, type StatusGroup } from "../../../lib/data";
import { addDays, downloadCsv, initials, localDate, money, shortDate, titleCase } from "../../../lib/format";

type Filter = "all" | StatusGroup;
type When = "any" | "today" | "week" | "past";

export default function PickupsPage() {
  return (
    <Suspense>
      <Pickups />
    </Suspense>
  );
}

function Pickups() {
  const { business } = useReadyAdmin();
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get("id");

  const [requests, setRequests] = useState<RequestRow[] | null>(null);
  const [people, setPeople] = useState<Map<string, Person>>(new Map());
  const [collectors, setCollectors] = useState<CollectorRow[]>([]);
  const [filter, setFilter] = useState<Filter>((params.get("status") as Filter | null) ?? "all");
  const [when, setWhen] = useState<When>("any");
  const [query, setQuery] = useState(params.get("q") ?? "");

  const load = useCallback(async () => {
    const [rows, team] = await Promise.all([fetchRequests(business.id), fetchCollectors(business.id)]);
    setPeople(await fetchPeople(rows.map((row) => row.client_id)));
    setCollectors(team);
    setRequests(rows);
  }, [business.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const collectorName = useCallback(
    (id: string | null) => (id ? collectors.find((collector) => collector.id === id)?.person?.full_name ?? "Collector" : null),
    [collectors]
  );

  const dated = useMemo(() => {
    const today = localDate();
    const weekEnd = localDate(addDays(new Date(), 7));
    const monthAgo = localDate(addDays(new Date(), -30));
    return (requests ?? []).filter((row) => {
      if (when === "today") return row.scheduled_date === today;
      if (when === "week") return row.scheduled_date >= today && row.scheduled_date <= weekEnd;
      if (when === "past") return row.scheduled_date < today && row.scheduled_date >= monthAgo;
      return true;
    });
  }, [requests, when]);

  const counts = useMemo(() => {
    const count = (group: StatusGroup) => dated.filter((row) => inGroup(row.status, group)).length;
    return { all: dated.length, waiting: count("waiting"), active: count("active"), payment: count("payment"), completed: count("completed"), cancelled: count("cancelled") };
  }, [dated]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return dated.filter((row) => {
      if (filter !== "all" && !inGroup(row.status, filter)) return false;
      if (!needle) return true;
      const resident = people.get(row.client_id);
      return [row.pickup_address, row.digital_address, row.contact_phone, resident?.full_name, resident?.phone, collectorName(row.collector_id)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [dated, filter, query, people, collectorName]);

  const selected = requests?.find((row) => row.id === openId) ?? null;
  const open = (id: string | null) => router.replace(id ? `/requests?id=${id}` : "/requests", { scroll: false });

  function exportCsv() {
    downloadCsv(
      `borlaman-pickups-${localDate()}.csv`,
      visible.map((row) => ({
        Date: row.scheduled_date,
        Time: row.scheduled_time,
        Status: titleCase(row.status),
        Resident: people.get(row.client_id)?.full_name ?? "",
        Phone: row.contact_phone ?? people.get(row.client_id)?.phone ?? "",
        Address: row.pickup_address,
        "GhanaPost GPS": row.digital_address ?? "",
        Waste: (row.waste_types ?? []).join(" / "),
        Bin: row.bin_size ?? "",
        Collector: collectorName(row.collector_id) ?? "",
        "Weight (kg)": row.weight_kg ?? "",
        "Estimate (GHS)": row.estimated_price ?? "",
        "Final (GHS)": row.final_price ?? ""
      }))
    );
  }

  return (
    <>
      <PageHeader
        title="Pickups"
        subtitle="Every booking for your business. Click one to assign a collector or cancel it."
        actions={
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!visible.length}>
            Export CSV
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "waiting", label: "Needs collector", count: counts.waiting },
              { value: "active", label: "In progress", count: counts.active },
              { value: "payment", label: "Awaiting payment", count: counts.payment },
              { value: "completed", label: "Completed", count: counts.completed },
              { value: "cancelled", label: "Cancelled", count: counts.cancelled }
            ]}
          />
          <div className="flex shrink-0 gap-2">
            <div className="relative min-w-0 flex-1 2xl:w-64 2xl:flex-none">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <Input className="h-10 pl-9 text-sm" placeholder="Search address, name, phone" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <Select className="h-10 w-40 shrink-0 text-sm" value={when} onChange={(event) => setWhen(event.target.value as When)}>
              <option value="any">Any date</option>
              <option value="today">Today</option>
              <option value="week">Next 7 days</option>
              <option value="past">Past 30 days</option>
            </Select>
          </div>
        </div>

        {requests === null ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : visible.length ? (
          <Table
            head={
              <tr>
                <Th>Pickup</Th>
                <Th>Resident</Th>
                <Th>Address</Th>
                <Th>Collector</Th>
                <Th>Status</Th>
                <Th className="text-right">Amount</Th>
              </tr>
            }
          >
            {visible.map((row) => {
              const resident = people.get(row.client_id);
              const collector = collectorName(row.collector_id);
              return (
                <tr key={row.id} onClick={() => open(row.id)} className="cursor-pointer transition-colors hover:bg-stone-50">
                  <Td>
                    <div className="font-semibold text-stone-900">{shortDate(row.scheduled_date)}</div>
                    <div className="text-xs text-stone-500">{row.scheduled_time}</div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar label={initials(resident?.full_name)} className="h-8 w-8 bg-stone-100 text-stone-600" />
                      <div>
                        <div className="font-medium text-stone-900">{resident?.full_name ?? "Resident"}</div>
                        <div className="text-xs text-stone-500">{row.contact_phone ?? resident?.phone ?? ""}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="max-w-64">
                    <div className="truncate text-stone-800">{row.pickup_address}</div>
                    <div className="truncate text-xs text-stone-500">
                      {(row.waste_types ?? []).map(titleCase).join(", ")}
                      {row.bin_size ? ` · ${row.bin_size} bin` : ""}
                    </div>
                  </Td>
                  <Td>{collector ? <span className="text-stone-800">{collector}</span> : row.status === "cancelled" ? <span className="text-stone-400">—</span> : <span className="text-amber-700">Unassigned</span>}</Td>
                  <Td>
                    <StatusBadge status={row.status} />
                  </Td>
                  <Td className="text-right font-semibold tabular-nums text-stone-900">
                    {row.final_price ? money(row.final_price) : row.estimated_price ? <span className="text-stone-500">~{money(row.estimated_price)}</span> : "—"}
                  </Td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <EmptyState
            icon={Truck}
            title={requests.length ? "No pickups match" : "No pickups yet"}
            body={requests.length ? "Try another filter or clear the search." : "When residents book pickups, they appear here."}
          />
        )}
      </Card>

      <PickupDrawer
        request={selected}
        resident={selected ? people.get(selected.client_id) ?? null : null}
        collectors={collectors}
        onClose={() => open(null)}
        onChanged={() => void load()}
      />
    </>
  );
}
