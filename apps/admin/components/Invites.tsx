"use client";

import { Check, Copy, MailPlus, Send, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useReadyAdmin } from "../lib/admin";
import { inviteLink, type Invite } from "../lib/data";
import { timeAgo } from "../lib/format";
import { supabase } from "../lib/supabase";
import { Avatar, Button, Drawer, Field, Input, Notice, Pill, Table, Td, Th } from "./ui";
import { initials } from "../lib/format";

const roleCopy = {
  collector: { noun: "collector", app: "the Borlaman Collector app" },
  business_admin: { noun: "admin", app: "the Borlaman Admin site" }
} as const;

/** The message an admin sends to the invitee (by WhatsApp, SMS or email). */
export function inviteMessage(invite: Pick<Invite, "role" | "code" | "full_name">, businessName: string) {
  const copy = roleCopy[invite.role];
  const first = invite.full_name.split(" ")[0] ?? invite.full_name;
  return [
    `Hi ${first}, you've been added as a ${copy.noun} for ${businessName} on Borlaman.`,
    `Set up your account here: ${inviteLink(invite.code)}`,
    `Your invite code is ${invite.code}. Use the email this message was sent for, and choose a password.`,
    invite.role === "collector" ? "Then sign in to the Borlaman Collector app with that email and password." : "Then sign in to the admin site with that email and password."
  ].join("\n");
}

export function CopyButton({ text, label = "Copy", size = "sm" }: { text: string; label?: string; size?: "sm" | "md" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size={size}
      variant="secondary"
      icon={copied ? Check : Copy}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}

/** Shows the code, link and ready-to-send message for an invite. */
export function InviteShare({ invite }: { invite: Invite }) {
  const { business } = useReadyAdmin();
  const message = inviteMessage(invite, business.name);
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="text-sm font-medium text-emerald-800">Invite code for {invite.email}</div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="font-mono text-2xl font-bold tracking-[0.2em] text-emerald-950">{invite.code}</span>
          <CopyButton text={invite.code} />
        </div>
        <div className="mt-2 text-xs text-emerald-800">Works once, with this email only. Expires in 14 days.</div>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-stone-700">Message to send them</span>
          <CopyButton text={message} label="Copy message" />
        </div>
        <pre className="whitespace-pre-wrap rounded-xl border border-stone-200 bg-white p-4 font-sans text-sm leading-relaxed text-stone-700">{message}</pre>
      </div>
    </div>
  );
}

/** Drawer form for inviting a collector or an admin. */
export function InviteDrawer({
  open,
  role,
  onClose,
  onCreated
}: {
  open: boolean;
  role: Invite["role"];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { business } = useReadyAdmin();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [rate, setRate] = useState("");
  const [areas, setAreas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<Invite | null>(null);
  const defaultRate = Number(business.pricing_config?.default_per_kg_rate ?? 8);
  const isCollector = role === "collector";

  useEffect(() => {
    if (!open) return;
    setFullName("");
    setEmail("");
    setPhone("");
    setRate("");
    setAreas("");
    setError(null);
    setCreated(null);
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (fullName.trim().length < 2) return setError("Enter their full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    const rateValue = rate.trim() ? Number(rate) : null;
    if (rateValue !== null && (!Number.isFinite(rateValue) || rateValue <= 0)) return setError("The rate must be more than 0.");

    setSaving(true);
    setError(null);
    const { data, error: inviteError } = await supabase.rpc("create_member_invite", {
      invite_role: role,
      invite_email: email.trim(),
      invite_full_name: fullName.trim(),
      invite_phone: phone.trim() || null,
      invite_per_kg_rate: isCollector ? rateValue : null,
      invite_service_areas: isCollector
        ? areas
            .split(",")
            .map((area) => area.trim())
            .filter(Boolean)
        : []
    });
    setSaving(false);
    if (inviteError) return setError(inviteError.message);
    setCreated(data as Invite);
    onCreated();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={created ? "Invite ready" : isCollector ? "Add a collector" : "Invite an admin"}
      subtitle={
        created
          ? "Send them the message below."
          : isCollector
            ? "They get a code to set up their account. Collectors you add are verified straight away."
            : "Admins can manage pickups, collectors, payments and settings."
      }
      footer={
        created ? (
          <Button className="w-full" variant="secondary" onClick={onClose}>
            Done
          </Button>
        ) : (
          <Button className="w-full" type="submit" form="invite-form" icon={Send} loading={saving}>
            Create invite
          </Button>
        )
      }
    >
      {created ? (
        <InviteShare invite={created} />
      ) : (
        <form id="invite-form" onSubmit={submit} className="space-y-4">
          {error ? <Notice>{error}</Notice> : null}
          <Field label="Full name">
            <Input autoFocus value={fullName} onChange={(event) => setFullName(event.target.value)} />
          </Field>
          <Field label="Email" hint="They'll sign in with this email.">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="Phone (optional)">
            <Input type="tel" placeholder="024 123 4567" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          {isCollector ? (
            <>
              <Field label="Rate per kg (optional)" hint={`Leave blank to use your default of GH₵${defaultRate}.`}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">GH₵</span>
                  <Input className="pl-12" inputMode="decimal" placeholder={String(defaultRate)} value={rate} onChange={(event) => setRate(event.target.value.replace(/[^\d.]/g, ""))} />
                </div>
              </Field>
              <Field label="Areas they cover (optional)" hint="Separate with commas, e.g. East Legon, Madina.">
                <Input value={areas} onChange={(event) => setAreas(event.target.value)} />
              </Field>
            </>
          ) : null}
        </form>
      )}
    </Drawer>
  );
}

/** Table of open invites with copy and cancel actions. */
export function InviteTable({ invites, onChanged }: { invites: Invite[]; onChanged: () => void }) {
  const [shown, setShown] = useState<Invite | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function revoke(invite: Invite) {
    if (!window.confirm(`Cancel the invite for ${invite.email}? The code will stop working.`)) return;
    setRevoking(invite.id);
    setError(null);
    const { error: revokeError } = await supabase.rpc("revoke_member_invite", { invite_id: invite.id });
    setRevoking(null);
    if (revokeError) return setError(revokeError.message);
    onChanged();
  }

  return (
    <>
      {error ? (
        <div className="p-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Table
        head={
          <tr>
            <Th>Invited</Th>
            <Th>Code</Th>
            <Th>Sent</Th>
            <Th className="text-right" />
          </tr>
        }
      >
        {invites.map((invite) => {
          const expired = new Date(invite.expires_at).getTime() < Date.now();
          return (
            <tr key={invite.id} className="hover:bg-stone-50/60">
              <Td>
                <div className="flex items-center gap-3">
                  <Avatar label={initials(invite.full_name)} className="bg-stone-100 text-stone-600" />
                  <div>
                    <div className="font-semibold text-stone-900">{invite.full_name}</div>
                    <div className="text-xs text-stone-500">{invite.email}</div>
                  </div>
                </div>
              </Td>
              <Td>
                <span className="font-mono text-sm tracking-wider text-stone-800">{invite.code}</span>
              </Td>
              <Td>{expired ? <Pill tone="danger">Expired</Pill> : <span className="text-stone-600">{timeAgo(invite.created_at)}</span>}</Td>
              <Td className="text-right">
                <div className="flex justify-end gap-2">
                  {!expired ? (
                    <Button size="sm" variant="secondary" icon={MailPlus} onClick={() => setShown(invite)}>
                      Share
                    </Button>
                  ) : null}
                  <Button size="sm" variant="ghost" icon={X} loading={revoking === invite.id} onClick={() => void revoke(invite)}>
                    Cancel
                  </Button>
                </div>
              </Td>
            </tr>
          );
        })}
      </Table>
      <Drawer open={shown !== null} onClose={() => setShown(null)} title="Share invite" subtitle={shown?.full_name}>
        {shown ? <InviteShare invite={shown} /> : null}
      </Drawer>
    </>
  );
}
