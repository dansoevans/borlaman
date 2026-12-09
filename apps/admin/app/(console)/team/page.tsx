"use client";

import { Ban, MailPlus, RotateCcw, ShieldCheck, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { InviteDrawer, InviteTable } from "../../../components/Invites";
import { Avatar, Button, Card, CardHeader, EmptyState, Notice, PageHeader, Pill, Skeleton, Table, Td, Th } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchMemberEmails, fetchOpenInvites, setMemberActive, type Invite } from "../../../lib/data";
import { initials, timeAgo } from "../../../lib/format";
import { supabase } from "../../../lib/supabase";

interface AdminRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: string;
  is_active: boolean | null;
  created_at: string;
}

export default function TeamPage() {
  const { business, profile } = useReadyAdmin();
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [emails, setEmails] = useState<Map<string, string | null>>(new Map());
  const [inviting, setInviting] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [{ data, error: loadError }, openInvites, memberEmails] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, phone, role, is_active, created_at")
        .eq("business_id", business.id)
        .in("role", ["business_admin", "super_admin"])
        .order("created_at"),
      fetchOpenInvites(business.id, "business_admin"),
      fetchMemberEmails()
    ]);
    if (loadError) setError(loadError.message);
    setAdmins((data ?? []) as AdminRow[]);
    setInvites(openInvites);
    setEmails(memberEmails);
  }, [business.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(admin: AdminRow) {
    const suspended = admin.is_active === false;
    if (!suspended && !window.confirm(`Suspend ${admin.full_name ?? "this admin"}? They won't be able to use the admin site until reactivated.`)) return;
    setBusy(admin.id);
    setError(null);
    try {
      await setMemberActive(admin.id, suspended);
      await load();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Admins"
        subtitle="People who can sign in to this site and manage your business. Each admin has their own email and password."
        actions={
          <Button icon={UserPlus} onClick={() => setInviting(true)}>
            Invite admin
          </Button>
        }
      />

      {error ? (
        <div className="mb-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}

      <Card>
        {admins === null ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 2 }, (_, index) => (
              <Skeleton key={index} className="h-14" />
            ))}
          </div>
        ) : (
          <Table
            head={
              <tr>
                <Th>Admin</Th>
                <Th>Email</Th>
                <Th>Joined</Th>
                <Th className="text-right" />
              </tr>
            }
          >
            {admins.map((admin) => {
              const isYou = admin.id === profile.id;
              const suspended = admin.is_active === false;
              const email = emails.get(admin.id);
              return (
                <tr key={admin.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar label={initials(admin.full_name)} className={suspended ? "bg-stone-100 text-stone-500" : undefined} />
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-stone-900">
                          {admin.full_name ?? "Admin"}
                          {isYou ? <Pill tone="info">You</Pill> : null}
                          {suspended ? <Pill tone="danger">Suspended</Pill> : null}
                          {admin.role === "super_admin" ? <Pill>Platform</Pill> : null}
                        </div>
                        <div className="text-xs text-stone-500">{admin.phone ?? "No phone"}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-stone-700">{email ?? <span className="text-stone-400">Phone sign-in only</span>}</Td>
                  <Td className="text-stone-600">{timeAgo(admin.created_at)}</Td>
                  <Td className="text-right">
                    {!isYou && admin.role !== "super_admin" ? (
                      <Button
                        size="sm"
                        variant={suspended ? "secondary" : "ghost"}
                        icon={suspended ? RotateCcw : Ban}
                        loading={busy === admin.id}
                        onClick={() => void toggle(admin)}
                      >
                        {suspended ? "Reactivate" : "Suspend"}
                      </Button>
                    ) : null}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Open invites" subtitle="Invites nobody has used yet." />
        {invites.length ? (
          <InviteTable invites={invites} onChanged={() => void load()} />
        ) : (
          <EmptyState icon={MailPlus} title="No open invites" body="Invite another admin to give them their own sign-in." />
        )}
      </Card>

      <div className="mt-6 flex items-start gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-sky-900">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
        <p>Admin accounts are separate from the resident and collector apps. Use a different email for each, so one person's admin access never mixes with their own pickups.</p>
      </div>

      <InviteDrawer open={inviting} role="business_admin" onClose={() => setInviting(false)} onCreated={() => void load()} />
    </>
  );
}
