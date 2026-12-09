"use client";

import { ArrowRight, BadgeCent, CalendarCheck, CircleCheck, Clock, Star, Truck, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar, Card, CardHeader, EmptyState, Pill, Skeleton, StatCard, StatusBadge } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import {
  fetchCollectors,
  fetchPeople,
  fetchRequests,
  fetchTransactions,
  type CollectorRow,
  type Person,
  type RequestRow,
  type TransactionRow
} from "../../../lib/data";
import { addDays, cx, initials, localDate, money, shortDate, timeAgo } from "../../../lib/format";

interface Data {
  requests: RequestRow[];
  collectors: CollectorRow[];
  transactions: TransactionRow[];
  people: Map<string, Person>;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default function OverviewPage() {
  const { business, profile } = useReadyAdmin();
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    void (async () => {
      const [requests, collectors, transactions] = await Promise.all([
        fetchRequests(business.id),
        fetchCollectors(business.id),
        fetchTransactions(business.id)
      ]);
      const people = await fetchPeople(requests.map((row) => row.client_id));
      setData({ requests, collectors, transactions, people });
    })();
  }, [business.id]);

  const stats = useMemo(() => {
    if (!data) return null;
    const today = localDate();
    const tomorrow = localDate(addDays(new Date(), 1));
    const monthStart = localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const live = data.requests.filter((row) => row.status !== "cancelled");
    const paid = data.transactions.filter((row) => row.payment_status === "paid" && localDate(new Date(row.created_at)) >= monthStart);
    const verified = data.collectors.filter((row) => row.is_verified);
    const rated = verified.filter((row) => Number(row.avg_rating) > 0);

    const days = Array.from({ length: 14 }, (_, index) => {
      const date = localDate(addDays(new Date(), index - 13));
      const onDay = live.filter((row) => row.scheduled_date === date);
      return { date, total: onDay.length, done: onDay.filter((row) => row.status === "completed").length };
    });

    return {
      todayCount: live.filter((row) => row.scheduled_date === today).length,
      todayUnassigned: live.filter((row) => row.scheduled_date === today && row.status === "pending").length,
      waiting: data.requests.filter((row) => row.status === "pending"),
      revenue: paid.reduce((sum, row) => sum + Number(row.amount), 0),
      fees: paid.reduce((sum, row) => sum + Number(row.platform_commission), 0),
      verified: verified.length,
      unverified: data.collectors.filter((row) => !row.is_verified),
      rating: rated.length ? rated.reduce((sum, row) => sum + Number(row.avg_rating), 0) / rated.length : null,
      days,
      urgent: data.requests
        .filter((row) => row.status === "pending" && row.scheduled_date <= tomorrow)
        .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date)),
      unpaid: data.requests.filter((row) => row.status === "awaiting_payment" && row.scheduled_date < today),
      recent: [...data.requests].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
      top: [...verified].sort((a, b) => Number(b.total_completed ?? 0) - Number(a.total_completed ?? 0)).slice(0, 5)
    };
  }, [data]);

  const firstName = profile.full_name?.split(" ")[0];
  const max = Math.max(1, ...(stats?.days.map((day) => day.total) ?? [1]));
  const attention = stats ? stats.urgent.length + stats.unpaid.length + stats.unverified.length : 0;

  return (
    <>
      <div className="mb-7">
        <p className="text-sm font-medium text-stone-500">
          {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-[28px]">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
      </div>

      {stats && data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Pickups today"
              value={String(stats.todayCount)}
              icon={CalendarCheck}
              hint={stats.todayUnassigned ? <span className="font-medium text-amber-700">{stats.todayUnassigned} still need a collector</span> : "All have a collector"}
            />
            <StatCard
              label="Waiting for a collector"
              value={String(stats.waiting.length)}
              icon={Clock}
              tone={stats.waiting.length ? "warning" : "neutral"}
              hint={
                stats.waiting.length ? (
                  <Link href="/requests?status=waiting" className="font-medium text-emerald-700 hover:underline">
                    Assign now
                  </Link>
                ) : (
                  "Nothing to assign"
                )
              }
            />
            <StatCard label="Collected this month" value={money(stats.revenue)} icon={BadgeCent} hint={`${money(stats.fees)} platform fee`} />
            <StatCard
              label="Verified collectors"
              value={String(stats.verified)}
              icon={UsersRound}
              tone="info"
              hint={stats.rating ? `Average rating ${stats.rating.toFixed(1)} ★` : "No ratings yet"}
            />
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader
                title="Pickups, last 14 days"
                subtitle={`${stats.days.reduce((sum, day) => sum + day.total, 0)} booked · ${stats.days.reduce((sum, day) => sum + day.done, 0)} completed`}
                action={
                  <div className="flex items-center gap-3 text-xs font-medium text-stone-500">
                    <span className="flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Completed
                    </span>
                    <span className="flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-sm bg-emerald-200" /> Other
                    </span>
                  </div>
                }
              />
              <div className="flex h-56 items-end gap-1.5 px-5 pb-5 pt-6 sm:gap-2.5">
                {stats.days.map((day) => {
                  const isToday = day.date === localDate();
                  return (
                    <div key={day.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${shortDate(day.date)}: ${day.total} booked, ${day.done} completed`}>
                      <span className="text-[11px] font-semibold tabular-nums text-stone-500 opacity-0 transition-opacity group-hover:opacity-100">{day.total}</span>
                      <div className="flex w-full max-w-9 flex-col justify-end overflow-hidden rounded-md bg-stone-100" style={{ height: `${Math.max(4, (day.total / max) * 100)}%` }}>
                        <div className="bg-emerald-200" style={{ height: `${day.total ? ((day.total - day.done) / day.total) * 100 : 0}%` }} />
                        <div className="bg-emerald-600" style={{ height: `${day.total ? (day.done / day.total) * 100 : 0}%` }} />
                      </div>
                      <span className={cx("text-[11px] tabular-nums", isToday ? "font-bold text-emerald-700" : "text-stone-400")}>
                        {Number(day.date.slice(8))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <CardHeader title="Needs your attention" subtitle={attention ? `${attention} item${attention === 1 ? "" : "s"}` : undefined} />
              {attention ? (
                <ul className="mt-3 divide-y divide-stone-100">
                  {stats.urgent.slice(0, 4).map((row) => (
                    <li key={row.id}>
                      <Link href={`/requests?id=${row.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                          <Truck size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-stone-900">No collector for {row.pickup_address}</span>
                          <span className="text-xs text-stone-500">
                            {shortDate(row.scheduled_date)}, {row.scheduled_time}
                          </span>
                        </span>
                        <ArrowRight size={16} className="text-stone-300" />
                      </Link>
                    </li>
                  ))}
                  {stats.unpaid.slice(0, 3).map((row) => (
                    <li key={row.id}>
                      <Link href={`/requests?id=${row.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                          <BadgeCent size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-stone-900">Unpaid: {row.pickup_address}</span>
                          <span className="text-xs text-stone-500">
                            {money(row.final_price)} since {shortDate(row.scheduled_date)}
                          </span>
                        </span>
                        <ArrowRight size={16} className="text-stone-300" />
                      </Link>
                    </li>
                  ))}
                  {stats.unverified.slice(0, 3).map((row) => (
                    <li key={row.id}>
                      <Link href="/collectors" className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                          <UsersRound size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-stone-900">Verify {row.person?.full_name ?? "a new collector"}</span>
                          <span className="text-xs text-stone-500">Signed up {timeAgo(row.created_at)}</span>
                        </span>
                        <ArrowRight size={16} className="text-stone-300" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={CircleCheck} title="All clear" body="Every pickup has a collector and nothing is overdue." />
              )}
            </Card>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader
                title="Latest bookings"
                action={
                  <Link href="/requests" className="text-sm font-semibold text-emerald-700 hover:underline">
                    View all
                  </Link>
                }
              />
              {stats.recent.length ? (
                <ul className="mt-3 divide-y divide-stone-100">
                  {stats.recent.map((row) => {
                    const resident = data.people.get(row.client_id);
                    return (
                      <li key={row.id}>
                        <Link href={`/requests?id=${row.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50">
                          <Avatar label={initials(resident?.full_name)} className="bg-stone-100 text-stone-600" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-stone-900">{row.pickup_address}</span>
                            <span className="text-xs text-stone-500">
                              {resident?.full_name ?? "Resident"} · for {shortDate(row.scheduled_date)} · booked {timeAgo(row.created_at)}
                            </span>
                          </span>
                          <StatusBadge status={row.status} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState icon={Truck} title="No bookings yet" body="Residents' pickups will show here as they book them." />
              )}
            </Card>

            <Card>
              <CardHeader title="Top collectors" subtitle="By pickups completed" />
              {stats.top.length ? (
                <ul className="mt-3 divide-y divide-stone-100">
                  {stats.top.map((row, index) => (
                    <li key={row.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="w-4 text-sm font-semibold text-stone-400">{index + 1}</span>
                      <Avatar label={initials(row.person?.full_name)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-stone-900">{row.person?.full_name ?? "Collector"}</span>
                        <span className="text-xs text-stone-500">
                          {row.total_completed ?? 0} done · {money(row.total_earnings)}
                        </span>
                      </span>
                      {Number(row.avg_rating) > 0 ? (
                        <Pill tone="warning">
                          <Star size={12} className="fill-current" /> {Number(row.avg_rating).toFixed(1)}
                        </Pill>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={UsersRound} title="No verified collectors" body="Verify collectors to start assigning pickups." />
              )}
            </Card>
          </section>
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      )}
    </>
  );
}
