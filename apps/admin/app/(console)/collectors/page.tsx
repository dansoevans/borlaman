"use client";

import { MailPlus, ShieldCheck, Star, UserPlus, UsersRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CollectorDrawer, collectorState } from "../../../components/CollectorDrawer";
import { InviteDrawer, InviteTable } from "../../../components/Invites";
import { Avatar, Button, Card, EmptyState, Input, Notice, PageHeader, Pill, Segmented, Skeleton, Table, Td, Th } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchCollectors, fetchMemberEmails, fetchOpenInvites, type CollectorRow, type Invite } from "../../../lib/data";
import { initials, money } from "../../../lib/format";
import { supabase } from "../../../lib/supabase";

type Filter = "active" | "pending" | "suspended" | "invited" | "all";

export default function CollectorsPage() {
  const { business } = useReadyAdmin();
  const [collectors, setCollectors] = useState<CollectorRow[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [emails, setEmails] = useState<Map<string, string | null>>(new Map());
  const [filter, setFilter] = useState<Filter | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [rows, openInvites, memberEmails] = await Promise.all([
        fetchCollectors(business.id),
        fetchOpenInvites(business.id, "collector"),
        fetchMemberEmails()
      ]);
      setCollectors(rows);
      setInvites(openInvites);
      setEmails(memberEmails);
      // Open on whichever list needs attention.
      setFilter((current) => current ?? (rows.some((row) => !row.is_verified && row.person?.is_active !== false) ? "pending" : "active"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load collectors.");
      setCollectors([]);
    }
  }, [business.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => {
    const all = collectors ?? [];
    const suspended = all.filter((row) => row.person?.is_active === false);
    const live = all.filter((row) => row.person?.is_active !== false);
    return {
      active: live.filter((row) => row.is_verified),
      pending: live.filter((row) => !row.is_verified),
      suspended,
      all
    };
  }, [collectors]);

  const term = query.trim().toLowerCase();
  const visible = (filter && filter !== "invited" ? groups[filter] : []).filter((row) => {
    if (!term) return true;
    const haystack = [row.person?.full_name, row.person?.phone, emails.get(row.user_id), ...(row.service_areas ?? [])].join(" ").toLowerCase();
    return haystack.includes(term);
  });
  const open = (collectors ?? []).find((row) => row.id === openId) ?? null;
  const defaultRate = Number(business.pricing_config?.default_per_kg_rate ?? 8);

  async function verify(row: CollectorRow) {
    setVerifying(row.id);
    setError(null);
    const { error: updateError } = await supabase.from("collectors").update({ is_verified: true }).eq("id", row.id);
    setVerifying(null);
    if (updateError) return setError(updateError.message);
    await load();
  }

  return (
    <>
      <PageHeader
        title="Collectors"
        subtitle="Add collectors, verify the ones who sign up themselves, and manage their rates, areas and access."
        actions={
          <Button icon={UserPlus} onClick={() => setAdding(true)}>
            Add collector
          </Button>
        }
      />

      {error ? (
        <div className="mb-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <Segmented
            value={filter ?? "active"}
            onChange={setFilter}
            options={[
              { value: "active", label: "Active", count: groups.active.length },
              { value: "pending", label: "Waiting for verification", count: groups.pending.length },
              { value: "invited", label: "Invited", count: invites.length },
              { value: "suspended", label: "Suspended", count: groups.suspended.length },
              { value: "all", label: "All", count: groups.all.length }
            ]}
          />
          {filter !== "invited" ? (
            <Input className="h-10 text-sm 2xl:w-64" placeholder="Search name, phone, email, area" value={query} onChange={(event) => setQuery(event.target.value)} />
          ) : null}
        </div>

        {collectors === null ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-14" />
            ))}
          </div>
        ) : filter === "invited" ? (
          invites.length ? (
            <InviteTable invites={invites} onChanged={() => void load()} />
          ) : (
            <EmptyState
              icon={MailPlus}
              title="No open invites"
              body="Use Add collector to invite someone. They get a code to set up their account and start verified."
              action={
                <Button icon={UserPlus} onClick={() => setAdding(true)}>
                  Add collector
                </Button>
              }
            />
          )
        ) : visible.length ? (
          <Table
            head={
              <tr>
                <Th>Collector</Th>
                <Th>Areas</Th>
                <Th className="text-right">Pickups</Th>
                <Th className="text-right">Rating</Th>
                <Th className="text-right">Earned</Th>
                <Th className="text-right">Rate per kg</Th>
                <Th className="text-right" />
              </tr>
            }
          >
            {visible.map((row) => {
              const state = collectorState(row);
              return (
                <tr key={row.id} onClick={() => setOpenId(row.id)} className="cursor-pointer transition-colors hover:bg-stone-50/60">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar label={initials(row.person?.full_name)} className={state.tone === "danger" ? "bg-stone-100 text-stone-500" : undefined} />
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-stone-900">
                          {row.person?.full_name ?? "Collector"}
                          <Pill tone={state.tone}>{state.label}</Pill>
                        </div>
                        <div className="text-xs text-stone-500">{row.person?.phone ?? emails.get(row.user_id) ?? "No contact yet"}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="max-w-48 truncate text-stone-700">{row.service_areas?.length ? row.service_areas.join(", ") : <span className="text-stone-400">Any</span>}</Td>
                  <Td className="text-right tabular-nums">{row.total_completed ?? 0}</Td>
                  <Td className="text-right">
                    {Number(row.avg_rating) > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium text-stone-800">
                        <Star size={13} className="fill-amber-400 text-amber-400" />
                        {Number(row.avg_rating).toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-stone-400">—</span>
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{money(row.total_earnings)}</Td>
                  <Td className="text-right tabular-nums">
                    {row.per_kg_rate !== null ? money(row.per_kg_rate) : <span className="text-stone-400">{money(defaultRate)} default</span>}
                  </Td>
                  <Td className="text-right">
                    {!row.is_verified && row.person?.is_active !== false ? (
                      <Button
                        size="sm"
                        loading={verifying === row.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          void verify(row);
                        }}
                      >
                        Verify
                      </Button>
                    ) : (
                      <span className="text-sm font-medium text-emerald-700">Manage</span>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <EmptyState
            icon={filter === "pending" ? ShieldCheck : UsersRound}
            title={term ? "No matches" : filter === "pending" ? "No one waiting" : filter === "suspended" ? "No one suspended" : "No collectors yet"}
            body={
              term
                ? "Try a different name, phone or area."
                : filter === "pending"
                  ? "Collectors who sign up in the Borlaman Collector app on their own appear here for you to verify."
                  : "Add a collector to send them an invite code."
            }
          />
        )}
      </Card>

      <CollectorDrawer collector={open} email={open ? emails.get(open.user_id) : null} onClose={() => setOpenId(null)} onChanged={load} />
      <InviteDrawer
        open={adding}
        role="collector"
        onClose={() => setAdding(false)}
        onCreated={() => {
          void load();
        }}
      />
    </>
  );
}
