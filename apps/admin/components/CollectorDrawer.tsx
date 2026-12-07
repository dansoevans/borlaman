"use client";

import type { RequestStatus } from "@borlaman/shared";
import { Ban, Mail, Phone, RotateCcw, ShieldCheck, ShieldOff, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useReadyAdmin } from "../lib/admin";
import { setMemberActive, type CollectorRow } from "../lib/data";
import { money, shortDate, timeAgo, titleCase } from "../lib/format";
import { supabase } from "../lib/supabase";
import { Button, Drawer, Field, Input, Notice, Pill, Select, StatusBadge } from "./ui";

interface Job {
  id: string;
  pickup_address: string;
  scheduled_date: string;
  status: RequestStatus;
  final_price: number | null;
  estimated_price: number | null;
}

const vehicleTypes = ["", "tricycle", "pickup_truck", "truck", "motorbike", "handcart", "other"];

export function collectorState(row: CollectorRow): { label: string; tone: "brand" | "warning" | "danger" } {
  if (row.person?.is_active === false) return { label: "Suspended", tone: "danger" };
  if (!row.is_verified) return { label: "Not verified", tone: "warning" };
  return { label: "Verified", tone: "brand" };
}

export function CollectorDrawer({
  collector,
  email,
  onClose,
  onChanged
}: {
  collector: CollectorRow | null;
  email: string | null | undefined;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { business } = useReadyAdmin();
  const defaultRate = Number(business.pricing_config?.default_per_kg_rate ?? 8);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [rate, setRate] = useState("");
  const [areas, setAreas] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [plate, setPlate] = useState("");
  const [license, setLicense] = useState("");
  const [busy, setBusy] = useState<"save" | "verify" | "active" | null>(null);
  const [notice, setNotice] = useState<{ tone: "danger" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (!collector) return;
    setRate(collector.per_kg_rate === null ? "" : String(collector.per_kg_rate));
    setAreas((collector.service_areas ?? []).join(", "));
    setVehicleType(collector.vehicle_info?.type ?? "");
    setPlate(collector.vehicle_info?.plate ?? "");
    setLicense(collector.license_number ?? "");
    setNotice(null);
    setJobs(null);
    void supabase
      .from("requests")
      .select("id, pickup_address, scheduled_date, status, final_price, estimated_price")
      .eq("collector_id", collector.id)
      .order("scheduled_date", { ascending: false })
      .limit(8)
      .then(({ data }) => setJobs((data ?? []) as Job[]));
  }, [collector]);

  if (!collector) return <Drawer open={false} onClose={onClose} title="" children={null} />;

  const suspended = collector.person?.is_active === false;
  const state = collectorState(collector);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!collector) return;
    const rateValue = rate.trim() === "" ? null : Number(rate);
    if (rateValue !== null && (!Number.isFinite(rateValue) || rateValue <= 0)) {
      return setNotice({ tone: "danger", text: "The rate must be more than 0, or blank for your default." });
    }
    setBusy("save");
    setNotice(null);
    const { error } = await supabase
      .from("collectors")
      .update({
        per_kg_rate: rateValue,
        service_areas: areas
          .split(",")
          .map((area) => area.trim())
          .filter(Boolean),
        license_number: license.trim() || null,
        vehicle_info: vehicleType || plate.trim() ? { type: vehicleType || null, plate: plate.trim() || null } : null
      })
      .eq("id", collector.id);
    setBusy(null);
    if (error) return setNotice({ tone: "danger", text: error.message });
    setNotice({ tone: "success", text: "Saved." });
    await onChanged();
  }

  async function toggleVerified() {
    if (!collector) return;
    setBusy("verify");
    setNotice(null);
    const { error } = await supabase.from("collectors").update({ is_verified: !collector.is_verified }).eq("id", collector.id);
    setBusy(null);
    if (error) return setNotice({ tone: "danger", text: error.message });
    await onChanged();
  }

  async function toggleActive() {
    if (!collector) return;
    const name = collector.person?.full_name ?? "this collector";
    if (!suspended && !window.confirm(`Suspend ${name}? They won't be able to sign in or take pickups until you reactivate them.`)) return;
    setBusy("active");
    setNotice(null);
    try {
      const openJobs = await setMemberActive(collector.user_id, suspended);
      await onChanged();
      if (!suspended && openJobs > 0) {
        setNotice({
          tone: "danger",
          text: `${name} still has ${openJobs} pickup${openJobs === 1 ? "" : "s"} in progress. Reassign or cancel them on the Pickups page.`
        });
      } else {
        setNotice({ tone: "success", text: suspended ? `${name} can work again.` : `${name} is suspended.` });
      }
    } catch (error) {
      setNotice({ tone: "danger", text: error instanceof Error ? error.message : "That didn't work." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={collector.person?.full_name ?? "Collector"}
      subtitle={
        <span className="flex items-center gap-2">
          <Pill tone={state.tone}>{state.label}</Pill>
          <span>joined {timeAgo(collector.created_at)}</span>
          {!suspended && collector.status === "online" ? <Pill tone="info">Online</Pill> : null}
        </span>
      }
      footer={
        <div className="flex flex-wrap gap-2">
          {!suspended ? (
            <Button
              variant={collector.is_verified ? "secondary" : "primary"}
              icon={collector.is_verified ? ShieldOff : ShieldCheck}
              loading={busy === "verify"}
              onClick={() => void toggleVerified()}
            >
              {collector.is_verified ? "Remove verification" : "Verify"}
            </Button>
          ) : null}
          <Button
            variant={suspended ? "primary" : "danger"}
            icon={suspended ? RotateCcw : Ban}
            loading={busy === "active"}
            onClick={() => void toggleActive()}
            className="ml-auto"
          >
            {suspended ? "Reactivate" : "Suspend"}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2 text-stone-700">
              <Phone size={15} className="text-stone-400" />
              {collector.person?.phone ? (
                <a href={`tel:${collector.person.phone}`} className="font-medium hover:text-emerald-700">
                  {collector.person.phone}
                </a>
              ) : (
                <span className="text-stone-400">No phone yet</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-stone-700">
              <Mail size={15} className="text-stone-400" />
              {email ? (
                <a href={`mailto:${email}`} className="font-medium hover:text-emerald-700">
                  {email}
                </a>
              ) : (
                <span className="text-stone-400">No email</span>
              )}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-stone-100 pt-4 text-center">
            <div>
              <div className="text-lg font-bold tabular-nums text-stone-900">{collector.total_completed ?? 0}</div>
              <div className="text-xs text-stone-500">Pickups</div>
            </div>
            <div>
              <div className="text-lg font-bold tabular-nums text-stone-900">{money(collector.total_earnings)}</div>
              <div className="text-xs text-stone-500">Earned</div>
            </div>
            <div>
              <div className="inline-flex items-center gap-1 text-lg font-bold text-stone-900">
                {Number(collector.avg_rating) > 0 ? (
                  <>
                    <Star size={15} className="fill-amber-400 text-amber-400" />
                    {Number(collector.avg_rating).toFixed(1)}
                  </>
                ) : (
                  "—"
                )}
              </div>
              <div className="text-xs text-stone-500">Rating</div>
            </div>
          </div>
        </section>

        <form onSubmit={save} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-sm font-semibold text-stone-900">Work details</div>
          <Field label="Rate per kg" hint={`Blank uses your default of GH₵${defaultRate}.`}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">GH₵</span>
              <Input className="pl-12" inputMode="decimal" placeholder={String(defaultRate)} value={rate} onChange={(event) => setRate(event.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          </Field>
          <Field label="Areas they cover" hint="Separate with commas.">
            <Input value={areas} onChange={(event) => setAreas(event.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Vehicle">
              <Select value={vehicleType} onChange={(event) => setVehicleType(event.target.value)}>
                {vehicleTypes.map((type) => (
                  <option key={type} value={type}>
                    {type ? titleCase(type) : "Not set"}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Number plate">
              <Input value={plate} onChange={(event) => setPlate(event.target.value.toUpperCase())} />
            </Field>
          </div>
          <Field label="Licence or ID number">
            <Input value={license} onChange={(event) => setLicense(event.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" loading={busy === "save"}>
            Save details
          </Button>
        </form>

        <section>
          <div className="mb-2 text-sm font-semibold text-stone-900">Recent pickups</div>
          {jobs === null ? (
            <div className="text-sm text-stone-400">Loading…</div>
          ) : jobs.length ? (
            <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
              {jobs.map((job) => (
                <Link key={job.id} href={`/requests?id=${job.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-stone-900">{job.pickup_address}</div>
                    <div className="text-xs text-stone-500">{shortDate(job.scheduled_date)}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm tabular-nums text-stone-700">{money(job.final_price ?? job.estimated_price)}</span>
                    <StatusBadge status={job.status} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">No pickups yet.</div>
          )}
        </section>
      </div>
    </Drawer>
  );
}
