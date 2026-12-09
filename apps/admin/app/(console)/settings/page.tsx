"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, Card, Field, Input, Notice, PageHeader } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { supabase } from "../../../lib/supabase";

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="grid gap-6 border-b border-stone-100 px-6 py-6 last:border-0 lg:grid-cols-[18rem_1fr]">
      <div>
        <h2 className="font-semibold text-stone-900">{title}</h2>
        <p className="mt-1 text-sm text-stone-500">{description}</p>
      </div>
      <div className="max-w-xl space-y-4">{children}</div>
    </div>
  );
}

function MoneyInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">GH₵</span>
      <Input className="pl-12" inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value.replace(/[^\d.]/g, ""))} />
    </div>
  );
}

export default function SettingsPage() {
  const { business, reloadBusiness } = useReadyAdmin();
  const pricing = business.pricing_config ?? {};
  const text = (value: unknown, fallback: number) => String(value ?? fallback);

  const [form, setForm] = useState({
    name: business.name,
    phone: business.contact_phone ?? "",
    email: business.contact_email ?? "",
    areas: (business.service_areas ?? []).join(", "),
    small: text(pricing.small, 15),
    medium: text(pricing.medium, 30),
    large: text(pricing.large, 50),
    perKg: text(pricing.default_per_kg_rate, 8),
    capacity: String(business.slot_capacity ?? 5)
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (message?.tone !== "success") return;
    const timer = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    const numbers = { small: Number(form.small), medium: Number(form.medium), large: Number(form.large), perKg: Number(form.perKg), capacity: Number(form.capacity) };
    if (!form.name.trim()) return setMessage({ tone: "danger", text: "Enter your business name." });
    if (Object.values(numbers).some((value) => !Number.isFinite(value) || value <= 0)) {
      return setMessage({ tone: "danger", text: "Prices, the per-kg rate and capacity must all be more than zero." });
    }

    setSaving(true);
    setMessage(null);
    const { error } = await supabase
      .from("businesses")
      .update({
        name: form.name.trim(),
        contact_phone: form.phone.trim() || null,
        contact_email: form.email.trim() || null,
        service_areas: form.areas.split(",").map((area) => area.trim()).filter(Boolean),
        pricing_config: { ...pricing, small: numbers.small, medium: numbers.medium, large: numbers.large, default_per_kg_rate: numbers.perKg },
        slot_capacity: Math.round(numbers.capacity)
      })
      .eq("id", business.id);
    setSaving(false);

    if (error) return setMessage({ tone: "danger", text: error.message });
    await reloadBusiness();
    setMessage({ tone: "success", text: "Settings saved. New bookings use them straight away." });
  }

  return (
    <form onSubmit={save}>
      <PageHeader
        title="Settings"
        subtitle="Your business details and the prices residents see when they book."
        actions={
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        }
      />

      {message ? (
        <div className="mb-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      ) : null}

      <Card>
        <Section title="Business" description="Shown to residents and collectors in the apps.">
          <Field label="Business name">
            <Input value={form.name} onChange={(event) => set("name")(event.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact phone">
              <Input type="tel" value={form.phone} onChange={(event) => set("phone")(event.target.value)} placeholder="030 000 0000" />
            </Field>
            <Field label="Contact email">
              <Input type="email" value={form.email} onChange={(event) => set("email")(event.target.value)} />
            </Field>
          </div>
          <Field label="Areas you serve" hint="Separate areas with commas, e.g. East Legon, Madina, Osu.">
            <Input value={form.areas} onChange={(event) => set("areas")(event.target.value)} />
          </Field>
        </Section>

        <Section title="Booking estimates" description="What residents see as the expected price for each bin size when they book.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Small bin">
              <MoneyInput value={form.small} onChange={set("small")} />
            </Field>
            <Field label="Medium bin">
              <MoneyInput value={form.medium} onChange={set("medium")} />
            </Field>
            <Field label="Large bin">
              <MoneyInput value={form.large} onChange={set("large")} />
            </Field>
          </div>
        </Section>

        <Section title="Final price" description="Collectors weigh the waste at pickup. The final price is the weight times the rate per kg.">
          <Field label="Default rate per kg" hint="Used for collectors who don't have their own rate on the Collectors page.">
            <MoneyInput value={form.perKg} onChange={set("perKg")} />
          </Field>
          <Field
            label="Platform fee"
            hint="Borlaman keeps this share of each payment. Contact Borlaman to change it."
          >
            <Input value={`${Number(business.commission_rate ?? 10)}%`} disabled />
          </Field>
        </Section>

        <Section title="Capacity" description="How many pickups residents can book in the same time slot. Full slots are greyed out in the app.">
          <Field label="Pickups per time slot">
            <Input inputMode="numeric" className="max-w-32" value={form.capacity} onChange={(event) => set("capacity")(event.target.value.replace(/\D/g, ""))} />
          </Field>
        </Section>
      </Card>
    </form>
  );
}
