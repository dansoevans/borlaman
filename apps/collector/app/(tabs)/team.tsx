import { getProfile, type Profile, channelName } from "@borlaman/shared";
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Divider,
  EmptyState,
  Input,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SkeletonList
} from "@borlaman/ui";
import { useFocusEffect } from "expo-router";
import { ShieldCheck, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import { ghs } from "../../lib/format";
import { supabase } from "../../lib/supabase";

interface TeamMember {
  id: string;
  user_id: string;
  is_verified: boolean | null;
  per_kg_rate: number | null;
  avg_rating: number | null;
  total_completed: number | null;
  service_areas: string[] | null;
  created_at: string;
  full_name: string | null;
  phone: string | null;
  area: string | null;
}

type Filter = "pending" | "verified";

function joinedLabel(iso: string) {
  return `Joined ${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

function MemberCard({
  member,
  onVerify,
  onSaveRate
}: {
  member: TeamMember;
  onVerify: (member: TeamMember, verified: boolean) => Promise<void>;
  onSaveRate: (member: TeamMember, rate: number) => Promise<boolean>;
}) {
  const [rate, setRate] = useState(member.per_kg_rate ? String(member.per_kg_rate) : "");
  const [rateError, setRateError] = useState<string | null>(null);
  const [savingRate, setSavingRate] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    setRate(member.per_kg_rate ? String(member.per_kg_rate) : "");
  }, [member.per_kg_rate]);

  const area = member.area ?? member.service_areas?.[0] ?? null;
  const rateChanged = rate.trim() !== (member.per_kg_rate ? String(member.per_kg_rate) : "");

  async function saveRate() {
    const value = Number(rate.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setRateError("Enter a rate above 0.");
      return;
    }
    setRateError(null);
    setSavingRate(true);
    await onSaveRate(member, value);
    setSavingRate(false);
  }

  function confirmVerify(verified: boolean) {
    const name = member.full_name ?? "this collector";
    Alert.alert(
      verified ? `Verify ${name}?` : `Remove verification?`,
      verified
        ? "They'll start seeing your business's pickup requests."
        : `${name} will stop seeing new requests until verified again.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: verified ? "Verify" : "Remove",
          style: verified ? "default" : "destructive",
          onPress: async () => {
            setVerifying(true);
            await onVerify(member, verified);
            setVerifying(false);
          }
        }
      ]
    );
  }

  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <Avatar name={member.full_name ?? "C"} size={48} />
        <View className="flex-1">
          <Text className="text-base font-bold text-stone-900 dark:text-stone-50" numberOfLines={1}>
            {member.full_name ?? "Unnamed collector"}
          </Text>
          <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={1}>
            {[member.phone, area].filter(Boolean).join(" · ") || "No contact details yet"}
          </Text>
          <Text className="mt-0.5 text-xs text-stone-400 dark:text-stone-500">{joinedLabel(member.created_at)}</Text>
        </View>
        <Badge tone={member.is_verified ? "brand" : "warning"}>{member.is_verified ? "Verified" : "Pending"}</Badge>
      </View>

      {member.is_verified ? (
        <Text className="mt-3 text-[13px] text-stone-500 dark:text-stone-400">
          {`${member.total_completed ?? 0} pickups · ${Number(member.avg_rating ?? 0) > 0 ? `${Number(member.avg_rating).toFixed(1)} rating` : "No ratings yet"}`}
        </Text>
      ) : null}

      <Divider className="my-4" />

      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <Input
            label="Rate per kg (GH₵)"
            keyboardType="decimal-pad"
            placeholder="e.g. 2.50"
            value={rate}
            onChangeText={setRate}
            {...(rateError ? { error: rateError } : {})}
          />
        </View>
        <Button size="sm" variant="secondary" loading={savingRate} disabled={!rateChanged} onPress={saveRate}>
          Save
        </Button>
      </View>
      {member.per_kg_rate ? (
        <Text className="mt-1 text-xs text-stone-400 dark:text-stone-500">{`Now ${ghs(member.per_kg_rate)} per kg`}</Text>
      ) : null}

      <View className="mt-4">
        {member.is_verified ? (
          <Button variant="danger" loading={verifying} onPress={() => confirmVerify(false)}>
            Remove verification
          </Button>
        ) : (
          <Button icon={ShieldCheck} loading={verifying} onPress={() => confirmVerify(true)}>
            Verify collector
          </Button>
        )}
      </View>
    </Card>
  );
}

export default function TeamScreen() {
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      setRefreshing(false);
      return;
    }
    const { data: profileData } = await getProfile(supabase, userData.user.id);
    const profile = profileData as Profile | null;
    const nextBusinessId = profile?.business_id ?? null;
    setBusinessId(nextBusinessId);

    if (!nextBusinessId) {
      setMembers([]);
      setLoaded(true);
      setRefreshing(false);
      return;
    }

    const { data: collectors, error: collectorsError } = await supabase
      .from("collectors")
      .select("id, user_id, is_verified, per_kg_rate, avg_rating, total_completed, service_areas, created_at")
      .eq("business_id", nextBusinessId)
      .order("created_at", { ascending: false });

    if (collectorsError) {
      setError(collectorsError.message);
      setLoaded(true);
      setRefreshing(false);
      return;
    }

    const rows = (collectors ?? []) as Omit<TeamMember, "full_name" | "phone" | "area">[];
    const userIds = rows.map((row) => row.user_id);
    const { data: profiles } = userIds.length
      ? await supabase.from("profiles").select("id, full_name, phone, address").in("id", userIds)
      : { data: [] };
    const byId = new Map(
      ((profiles ?? []) as Pick<Profile, "id" | "full_name" | "phone" | "address">[]).map((item) => [item.id, item])
    );

    setMembers(
      rows.map((row) => {
        const person = byId.get(row.user_id);
        return {
          ...row,
          full_name: person?.full_name ?? null,
          phone: person?.phone ?? null,
          area: person?.address?.city ?? null
        };
      })
    );
    setLoaded(true);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(() => {
    if (!businessId) return;
    const channel = supabase
      .channel(channelName(`team:${businessId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "collectors", filter: `business_id=eq.${businessId}` },
        () => void load()
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [businessId, load]);

  async function setVerified(member: TeamMember, verified: boolean) {
    setError(null);
    const { error: updateError } = await supabase
      .from("collectors")
      .update({ is_verified: verified })
      .eq("id", member.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setMembers((current) => current.map((item) => (item.id === member.id ? { ...item, is_verified: verified } : item)));
  }

  async function saveRate(member: TeamMember, rate: number) {
    setError(null);
    const { error: updateError } = await supabase
      .from("collectors")
      .update({ per_kg_rate: rate })
      .eq("id", member.id);
    if (updateError) {
      setError(updateError.message);
      return false;
    }
    setMembers((current) => current.map((item) => (item.id === member.id ? { ...item, per_kg_rate: rate } : item)));
    return true;
  }

  const pending = useMemo(() => members.filter((member) => !member.is_verified), [members]);
  const verified = useMemo(() => members.filter((member) => member.is_verified), [members]);
  const visible = filter === "pending" ? pending : verified;

  function body() {
    if (!loaded) return <SkeletonList />;
    if (!businessId) {
      return (
        <EmptyState
          icon={UsersRound}
          title="No business linked"
          body="This account isn't linked to a business yet, so there's no team to manage."
        />
      );
    }
    if (visible.length === 0) {
      return (
        <EmptyState
          icon={UsersRound}
          title={filter === "pending" ? "No one waiting" : "No verified collectors yet"}
          body={
            filter === "pending"
              ? "Collectors who sign up for your business appear here for you to verify."
              : "Verify collectors from the Pending tab so they can take pickups."
          }
        />
      );
    }
    return (
      <View className="gap-4">
        {visible.map((member) => (
          <MemberCard key={member.id} member={member} onVerify={setVerified} onSaveRate={saveRate} />
        ))}
      </View>
    );
  }

  return (
    <Screen keyboard refreshing={refreshing} onRefresh={load}>
      <ScreenHeader title="Team" subtitle="Verify collectors and set their rates" />
      {error ? <Banner className="mb-4" tone="danger" title="Couldn't update" body={error} /> : null}
      {businessId ? (
        <SegmentedControl<Filter>
          className="mb-5"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "pending", label: "Pending", count: pending.length },
            { value: "verified", label: "Verified", count: verified.length }
          ]}
        />
      ) : null}
      {body()}
    </Screen>
  );
}
