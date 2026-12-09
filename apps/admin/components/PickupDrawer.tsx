"use client";

import { requestStatusLabels, type RequestStatus } from "@borlaman/shared";
import { CalendarClock, MapPin, Phone, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { fetchEvents, type CollectorRow, type Person, type RequestEvent, type RequestRow } from "../lib/data";
import { cx, dateTime, money, shortDate, titleCase } from "../lib/format";
import { supabase } from "../lib/supabase";
import { Button, Drawer, Field, Notice, Select, StatusBadge, Textarea } from "./ui";

const assignable: RequestStatus[] = ["pending", "assigned"];
const cancellable: RequestStatus[] = ["pending", "assigned", "accepted", "on_the_way", "arrived"];

function eventLabel(event: RequestEvent) {
  if (event.event === "rescheduled") {
    const to = event.details?.to_date as string | undefined;
    return to ? `Rescheduled to ${shortDate(to)}, ${String(event.details?.to_time ?? "")}` : "Rescheduled";
  }
  if (event.event === "pending") return "Booked";
  if (event.event === "released") return "Collector handed it back";
  if (event.event === "awaiting_payment") return "Payment requested";
  if (event.event === "completed") return "Paid and completed";
  return requestStatusLabels[event.event as RequestStatus] ?? titleCase(event.event);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-2.5 text-sm">
      <span className="text-stone-500">{label}</span>
      <span className="text-right font-medium text-stone-900">{children}</span>
    </div>
  );
}

export function PickupDrawer({
  request,
  resident,
  collectors,
  onClose,
  onChanged
}: {
  request: RequestRow | null;
  resident: Person | null;
  collectors: CollectorRow[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [events, setEvents] = useState<RequestEvent[]>([]);
  const [collectorId, setCollectorId] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"assign" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEvents([]);
    setError(null);
    setCancelling(false);
    setReason("");
    setCollectorId(request?.collector_id ?? "");
    if (request) void fetchEvents(request.id).then(setEvents);
  }, [request]);

  const assigned = collectors.find((collector) => collector.id === request?.collector_id) ?? null;
  const verified = collectors.filter((collector) => collector.is_verified);

  async function assign() {
    if (!request || !collectorId) return;
    setBusy("assign");
    setError(null);
    const { error: updateError } = await supabase
      .from("requests")
      .update({ collector_id: collectorId, status: "assigned" })
      .eq("id", request.id);
    setBusy(null);
    if (updateError) setError(updateError.message);
    else onChanged();
  }

  async function cancel() {
    if (!request) return;
    setBusy("cancel");
    setError(null);
    const { error: updateError } = await supabase
      .from("requests")
      .update({ status: "cancelled", cancel_reason: reason.trim() || "Cancelled by the business" })
      .eq("id", request.id);
    setBusy(null);
    if (updateError) setError(updateError.message);
    else onChanged();
  }

  const price = request?.final_price ?? request?.estimated_price ?? null;

  return (
    <Drawer
      open={Boolean(request)}
      onClose={onClose}
      title={request ? request.pickup_address : ""}
      subtitle={request ? `Booked ${dateTime(request.created_at)}` : undefined}
      footer={
        request && cancellable.includes(request.status) ? (
          cancelling ? (
            <div className="space-y-3">
              <Field label="Reason (the resident sees this)">
                <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. No collector available in this area" />
              </Field>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setCancelling(false)}>
                  Keep pickup
                </Button>
                <Button variant="danger" className="flex-1" loading={busy === "cancel"} onClick={() => void cancel()}>
                  Cancel pickup
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" className="w-full" onClick={() => setCancelling(true)}>
              Cancel this pickup
            </Button>
          )
        ) : undefined
      }
    >
      {request ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={request.status} />
            {price !== null ? (
              <span className="text-sm font-semibold text-stone-900">
                {request.final_price ? money(request.final_price) : `About ${money(price)}`}
              </span>
            ) : null}
          </div>

          {error ? <Notice>{error}</Notice> : null}

          <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div className="flex gap-3 text-sm">
              <CalendarClock size={18} className="mt-0.5 shrink-0 text-emerald-700" />
              <span className="font-medium text-stone-900">
                {shortDate(request.scheduled_date)} at {request.scheduled_time}
              </span>
            </div>
            <div className="flex gap-3 text-sm">
              <MapPin size={18} className="mt-0.5 shrink-0 text-emerald-700" />
              <span className="text-stone-700">
                {request.pickup_address}
                {request.digital_address ? <span className="block text-stone-500">GhanaPost GPS {request.digital_address}</span> : null}
              </span>
            </div>
            <div className="flex gap-3 text-sm">
              <UserRound size={18} className="mt-0.5 shrink-0 text-emerald-700" />
              <span className="text-stone-700">
                {resident?.full_name ?? "Resident"}
                {request.contact_phone ?? resident?.phone ? (
                  <a href={`tel:${request.contact_phone ?? resident?.phone}`} className="ml-2 inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <Phone size={13} />
                    {request.contact_phone ?? resident?.phone}
                  </a>
                ) : null}
              </span>
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-stone-900">Collector</h3>
            {assigned ? (
              <p className="mb-3 text-sm text-stone-700">
                <span className="font-semibold text-stone-900">{assigned.person?.full_name ?? "Collector"}</span>
                {assigned.person?.phone ? <span className="text-stone-500"> · {assigned.person.phone}</span> : null}
              </p>
            ) : (
              <p className="mb-3 text-sm text-stone-500">No collector yet.</p>
            )}
            {assignable.includes(request.status) ? (
              verified.length ? (
                <div className="flex gap-2">
                  <Select value={collectorId} onChange={(event) => setCollectorId(event.target.value)} className="flex-1">
                    <option value="">Choose a collector…</option>
                    {verified.map((collector) => (
                      <option key={collector.id} value={collector.id}>
                        {collector.person?.full_name ?? "Collector"}
                        {collector.service_areas?.length ? ` · ${collector.service_areas.join(", ")}` : ""}
                      </option>
                    ))}
                  </Select>
                  <Button
                    loading={busy === "assign"}
                    disabled={!collectorId || collectorId === request.collector_id}
                    onClick={() => void assign()}
                  >
                    {request.collector_id ? "Reassign" : "Assign"}
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-stone-500">Verify a collector first to assign pickups.</p>
              )
            ) : null}
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white px-4 py-1.5">
            <div className="divide-y divide-stone-100">
              <Row label="Waste">{(request.waste_types ?? []).map(titleCase).join(", ") || "—"}</Row>
              <Row label="Bin">{request.bin_size ? titleCase(request.bin_size) : "—"}</Row>
              <Row label="Estimate">{request.estimated_price !== null ? money(request.estimated_price) : "—"}</Row>
              {request.weight_kg ? (
                <Row label="Final">
                  {money(request.final_price)} · {request.weight_kg} kg × {money(request.per_kg_rate)}
                </Row>
              ) : null}
              {request.client_notes ? <Row label="Resident's note">{request.client_notes}</Row> : null}
              {request.cancel_reason ? <Row label="Cancel reason">{request.cancel_reason}</Row> : null}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-stone-900">History</h3>
            {events.length ? (
              <ol className="relative space-y-4 border-l-2 border-stone-200 pl-5">
                {events.map((event, index) => (
                  <li key={event.id} className="relative">
                    <span
                      className={cx(
                        "absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white",
                        index === events.length - 1 ? "bg-emerald-600" : "bg-stone-300"
                      )}
                    />
                    <div className="text-sm font-medium text-stone-900">{eventLabel(event)}</div>
                    <div className="text-xs text-stone-500">{dateTime(event.created_at)}</div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-stone-500">No history yet.</p>
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}
