"use client";

import { Ban, Download, Home, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar, Button, Card, EmptyState, Input, Notice, PageHeader, Pill, Segmented, Skeleton, Table, Td, Th } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchRequests, setMemberActive, type RequestRow } from "../../../lib/data";
import { downloadCsv, initials, money, shortDate, timeAgo } from "../../../lib/format";
import { supabase } from "../../../lib/supabase";

interface Resident {
  id: string;
  full_name: string | null;
  phone: string | null;
  address: { street?: string | null; city?: string | null } | null;
  is_active: boolean | null;
  created_at: string;
}

interface ResidentStats {
  total: number;
  completed: number;
  spent: number;
  last: string | null;
}

type Filter = "all" | "booked" | "never" | "suspended";

export default function ResidentsPage() {
  const { business } = useReadyAdmin();
  const [residents, setResidents] = useState<Resident[] | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [{ data, error: loadError }, rows] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, phone, address, is_active, created_at")
        .eq("business_id", business.id)
        .eq("role", "client")
        .order("created_at", { ascending: false })
        .limit(2000),
      fetchRequests(business.id)
    ]);
    if (loadError) setError(loadError.message);
    setResidents((data ?? []) as Resident[]);
    setRequests(rows);
  }, [business.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const map = new Map<string, ResidentStats>();
    for (const request of requests) {
      const entry = map.get(request.client_id) ?? { total: 0, completed: 0, spent: 0, last: null };
      entry.total += 1;
      if (request.status === "completed") {
        entry.completed += 1;
        entry.spent += Number(request.final_price ?? 0);
      }
      if (!entry.last || request.scheduled_date > entry.last) entry.last = request.scheduled_date;
      map.set(request.client_id, entry);
    }
    return map;
  }, [requests]);

  const term = query.trim().toLowerCase();
  const list = residents ?? [];
  const counts = {
    all: list.length,
    booked: list.filter((resident) => stats.has(resident.id)).length,
    never: list.filter((resident) => !stats.has(resident.id)).length,
    suspended: list.filter((resident) => resident.is_active === false).length
  };
  const visible = list.filter((resident) => {
    if (filter === "booked" && !stats.has(resident.id)) return false;
    if (filter === "never" && stats.has(resident.id)) return false;
    if (filter === "suspended" && resident.is_active !== false) return false;
    if (!term) return true;
    return [resident.full_name, resident.phone, resident.address?.street, resident.address?.city].join(" ").toLowerCase().includes(term);
  });

  async function toggle(resident: Resident) {
    const suspended = resident.is_active === false;
    if (!suspended && !window.confirm(`Suspend ${resident.full_name ?? "this resident"}? They won't be able to book pickups until reactivated.`)) return;
    setBusy(resident.id);
    setError(null);
    try {
      await setMemberActive(resident.id, suspended);
      await load();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  }

  function exportCsv() {
    downloadCsv(
      `borlaman-residents-${new Date().toISOString().slice(0, 10)}.csv`,
      visible.map((resident) => {
        const entry = stats.get(resident.id);
        return {
          Name: resident.full_name ?? "",
          Phone: resident.phone ?? "",
          Address: [resident.address?.street, resident.address?.city].filter(Boolean).join(", "),
          Joined: resident.created_at.slice(0, 10),
          Pickups: entry?.total ?? 0,
          Completed: entry?.completed ?? 0,
          "Spent (GHS)": (entry?.spent ?? 0).toFixed(2),
          "Last pickup": entry?.last ?? "",
          Status: resident.is_active === false ? "Suspended" : "Active"
        };
      })
    );
  }

  return (
    <>
      <PageHeader
        title="Residents"
        subtitle="Everyone who uses the Borlaman app to book pickups with you."
        actions={
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!visible.length}>
            Export CSV
          </Button>
        }
      />

      {error ? (
        <div className="mb-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 xl:flex-row xl:items-center xl:justify-between">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "booked", label: "Have booked", count: counts.booked },
              { value: "never", label: "Never booked", count: counts.never },
              { value: "suspended", label: "Suspended", count: counts.suspended }
            ]}
          />
          <Input className="h-10 text-sm xl:w-64" placeholder="Search name, phone, address" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>

        {residents === null ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-14" />
            ))}
          </div>
        ) : visible.length ? (
          <Table
            head={
              <tr>
                <Th>Resident</Th>
                <Th>Address</Th>
                <Th className="text-right">Pickups</Th>
                <Th className="text-right">Spent</Th>
                <Th>Last pickup</Th>
                <Th className="text-right" />
              </tr>
            }
          >
            {visible.map((resident) => {
              const entry = stats.get(resident.id);
              const suspended = resident.is_active === false;
              return (
                <tr key={resident.id} className="hover:bg-stone-50/60">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar label={initials(resident.full_name)} className={suspended ? "bg-stone-100 text-stone-500" : undefined} />
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-stone-900">
                          {resident.full_name ?? "Resident"}
                          {suspended ? <Pill tone="danger">Suspended</Pill> : null}
                        </div>
                        <div className="text-xs text-stone-500">
                          {resident.phone ?? "No phone"} · joined {timeAgo(resident.created_at)}
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td className="max-w-56 truncate text-stone-700">
                    {[resident.address?.street, resident.address?.city].filter(Boolean).join(", ") || <span className="text-stone-400">—</span>}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {entry ? (
                      <Link href={`/requests?q=${encodeURIComponent(resident.full_name ?? "")}`} className="font-medium text-emerald-700 hover:underline">
                        {entry.completed}/{entry.total}
                      </Link>
                    ) : (
                      <span className="text-stone-400">0</span>
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{entry?.spent ? money(entry.spent) : <span className="text-stone-400">—</span>}</Td>
                  <Td className="text-stone-600">{entry?.last ? shortDate(entry.last) : <span className="text-stone-400">Never</span>}</Td>
                  <Td className="text-right">
                    <Button
                      size="sm"
                      variant={suspended ? "secondary" : "ghost"}
                      icon={suspended ? RotateCcw : Ban}
                      loading={busy === resident.id}
                      onClick={() => void toggle(resident)}
                    >
                      {suspended ? "Reactivate" : "Suspend"}
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <EmptyState icon={Home} title={term ? "No matches" : "No residents here"} body={term ? "Try a different name, phone or address." : "Residents appear once they sign up in the Borlaman app."} />
        )}
      </Card>
    </>
  );
}
