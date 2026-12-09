"use client";

import { BadgeCent, Banknote, Building2, Download, Percent } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, PageHeader, Pill, Select, Skeleton, StatCard, Table, Td, Th } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchCollectors, fetchPeople, fetchRequests, fetchTransactions, type CollectorRow, type Person, type RequestRow, type TransactionRow } from "../../../lib/data";
import { dateTime, downloadCsv, localDate, money } from "../../../lib/format";

interface Data {
  transactions: TransactionRow[];
  requests: Map<string, RequestRow>;
  people: Map<string, Person>;
  collectors: Map<string, CollectorRow>;
}

function monthKey(iso: string) {
  return localDate(new Date(iso)).slice(0, 7);
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export default function PaymentsPage() {
  const { business } = useReadyAdmin();
  const [data, setData] = useState<Data | null>(null);
  const [month, setMonth] = useState(localDate().slice(0, 7));

  useEffect(() => {
    void (async () => {
      const [transactions, requests, collectors] = await Promise.all([
        fetchTransactions(business.id),
        fetchRequests(business.id),
        fetchCollectors(business.id)
      ]);
      const people = await fetchPeople(transactions.map((row) => row.client_id));
      setData({
        transactions,
        requests: new Map(requests.map((row) => [row.id, row])),
        people,
        collectors: new Map(collectors.map((row) => [row.id, row]))
      });
    })();
  }, [business.id]);

  const months = useMemo(() => {
    const keys = new Set([localDate().slice(0, 7), ...(data?.transactions ?? []).map((row) => monthKey(row.created_at))]);
    return [...keys].sort().reverse();
  }, [data]);

  const visible = useMemo(
    () => (data?.transactions ?? []).filter((row) => month === "all" || monthKey(row.created_at) === month),
    [data, month]
  );

  const totals = useMemo(() => {
    const paid = visible.filter((row) => row.payment_status === "paid");
    const sum = (rows: TransactionRow[], key: "amount" | "platform_commission" | "business_share") => rows.reduce((total, row) => total + Number(row[key]), 0);
    const cash = paid.filter((row) => row.payment_method === "cash");
    return {
      collected: sum(paid, "amount"),
      fee: sum(paid, "platform_commission"),
      share: sum(paid, "business_share"),
      cash: sum(cash, "amount"),
      online: sum(paid, "amount") - sum(cash, "amount"),
      count: paid.length
    };
  }, [visible]);

  function exportCsv() {
    if (!data) return;
    downloadCsv(
      `borlaman-payments-${month}.csv`,
      visible.map((row) => ({
        Date: new Date(row.created_at).toISOString().slice(0, 10),
        Pickup: data.requests.get(row.request_id)?.pickup_address ?? "",
        Resident: data.people.get(row.client_id)?.full_name ?? "",
        Collector: row.collector_id ? data.collectors.get(row.collector_id)?.person?.full_name ?? "" : "",
        Method: row.payment_method ?? row.payment_provider ?? "",
        Status: row.payment_status,
        "Amount (GHS)": Number(row.amount).toFixed(2),
        "Platform fee (GHS)": Number(row.platform_commission).toFixed(2),
        "Your share (GHS)": Number(row.business_share).toFixed(2)
      }))
    );
  }

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle={`Cash and online payments. Borlaman keeps a ${Number(business.commission_rate ?? 10)}% platform fee on each one.`}
        actions={
          <>
            <Select className="h-10 w-44 shrink-0 text-sm" value={month} onChange={(event) => setMonth(event.target.value)}>
              {months.map((key) => (
                <option key={key} value={key}>
                  {monthLabel(key)}
                </option>
              ))}
              <option value="all">All time</option>
            </Select>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!visible.length}>
              Export CSV
            </Button>
          </>
        }
      />

      {data ? (
        <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Collected" value={money(totals.collected)} icon={BadgeCent} hint={`${totals.count} paid pickup${totals.count === 1 ? "" : "s"}`} />
            <StatCard label="Your share" value={money(totals.share)} icon={Building2} tone="info" />
            <StatCard label="Platform fee" value={money(totals.fee)} icon={Percent} tone="neutral" />
            <StatCard label="Cash / online" value={money(totals.cash)} icon={Banknote} tone="warning" hint={`${money(totals.online)} paid online`} />
          </section>

          <Card>
            {visible.length ? (
              <Table
                head={
                  <tr>
                    <Th>Date</Th>
                    <Th>Pickup</Th>
                    <Th>Collector</Th>
                    <Th>Method</Th>
                    <Th className="text-right">Amount</Th>
                    <Th className="text-right">Fee</Th>
                    <Th className="text-right">Your share</Th>
                  </tr>
                }
              >
                {visible.map((row) => {
                  const request = data.requests.get(row.request_id);
                  const collector = row.collector_id ? data.collectors.get(row.collector_id) : undefined;
                  return (
                    <tr key={row.id} className="hover:bg-stone-50/60">
                      <Td className="whitespace-nowrap text-stone-700">{dateTime(row.created_at)}</Td>
                      <Td className="max-w-64">
                        <Link href={`/requests?id=${row.request_id}`} className="block truncate font-medium text-stone-900 hover:text-emerald-700">
                          {request?.pickup_address ?? "Pickup"}
                        </Link>
                        <div className="text-xs text-stone-500">{data.people.get(row.client_id)?.full_name ?? "Resident"}</div>
                      </Td>
                      <Td className="text-stone-700">{collector?.person?.full_name ?? "—"}</Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Pill tone={row.payment_method === "cash" ? "warning" : "info"}>{row.payment_method === "cash" ? "Cash" : "Online"}</Pill>
                          {row.payment_status !== "paid" ? <Pill tone="danger">{row.payment_status}</Pill> : null}
                        </div>
                      </Td>
                      <Td className="text-right font-semibold tabular-nums text-stone-900">{money(row.amount)}</Td>
                      <Td className="text-right tabular-nums text-stone-500">{money(row.platform_commission)}</Td>
                      <Td className="text-right font-medium tabular-nums text-emerald-800">{money(row.business_share)}</Td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <EmptyState icon={BadgeCent} title="No payments in this period" body="Payments appear here when residents pay online or a collector marks a pickup paid in cash." />
            )}
          </Card>
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}
    </>
  );
}
