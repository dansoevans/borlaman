import { getCollectorRatings, signOut, updateProfile, type NotificationPrefs, type Rating } from "@borlaman/shared";
import {
  Appear,
  HeroBadge,
  ListRow,
  ProfileHero,
  PulseDot,
  RatingStars,
  Screen,
  ScreenHeader,
  SettingsGroup,
  SwitchRow,
  colors,
  haptic,
  showToast
} from "@borlaman/ui";
import Constants from "expo-constants";
import { router } from "expo-router";
import {
  BadgeCheck,
  BellRing,
  CircleHelp,
  Clock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Smartphone,
  Recycle,
  UsersRound,
  Wallet
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Switch, Text, View } from "react-native";
import { pickAvatar, saveAvatar } from "../../lib/avatar";
import { setCollectorOnline, useCollectorContext } from "../../lib/collector";
import { ghs, timeAgo } from "../../lib/format";
import { hasRemotePush, unregisterPushNotifications } from "../../lib/push";
import { supabase } from "../../lib/supabase";

interface Totals {
  completed: number;
  earned: number;
  kg: number;
}

const compactGhs = (value: number) => `GH₵${Math.round(value).toLocaleString()}`;

export default function CollectorProfileScreen() {
  const { profile, email, collector, isAdmin, reload } = useCollectorContext();
  const [totals, setTotals] = useState<Totals>({ completed: 0, earned: 0, kg: 0 });
  const [reviews, setReviews] = useState<Rating[]>([]);
  const [online, setOnline] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>({});
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setOnline(collector?.status === "online" || collector?.status === "on_job");
  }, [collector?.status]);

  useEffect(() => {
    setPrefs(profile?.notification_prefs ?? {});
    setAvatarUri(profile?.avatar_url ?? null);
  }, [profile]);

  const collectorId = collector?.id ?? null;
  const loadWork = useCallback(async () => {
    if (!collectorId) return;
    const [{ data: done }, { data: ratings }] = await Promise.all([
      supabase.from("requests").select("final_price, weight_kg").eq("collector_id", collectorId).eq("status", "completed"),
      getCollectorRatings(supabase, collectorId, 0, 3)
    ]);
    const rows = (done ?? []) as { final_price: number | null; weight_kg: number | null }[];
    setTotals({
      completed: rows.length,
      earned: rows.reduce((sum, row) => sum + Number(row.final_price ?? 0), 0),
      kg: rows.reduce((sum, row) => sum + Number(row.weight_kg ?? 0), 0)
    });
    setReviews((ratings ?? []) as Rating[]);
  }, [collectorId]);

  useEffect(() => {
    void loadWork();
  }, [loadWork]);

  async function refresh() {
    setRefreshing(true);
    await Promise.all([reload(), loadWork()]);
    setRefreshing(false);
  }

  async function toggleOnline(next: boolean) {
    if (!collectorId) return;
    haptic(next ? "success" : "light");
    setOnline(next);
    const { error } = await setCollectorOnline(collectorId, next);
    if (error) {
      setOnline(!next);
      showToast("Couldn't update status", "error");
    }
  }

  async function changePhoto() {
    if (!profile) return;
    try {
      const asset = await pickAvatar();
      if (!asset) return;
      setUploading(true);
      const { data, error } = await saveAvatar(profile.id, asset);
      if (error || !data) throw error ?? new Error("Upload failed");
      setAvatarUri(data.publicUrl);
      showToast("Photo updated");
    } catch (error) {
      showToast(error instanceof Error && error.message.startsWith("Allow") ? error.message : "Couldn't update your photo", "error");
    } finally {
      setUploading(false);
    }
  }

  async function setPref(key: keyof NotificationPrefs, value: boolean) {
    if (!profile) return;
    const previous = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    const { error } = await updateProfile(supabase, profile.id, { notification_prefs: next });
    if (error) {
      setPrefs(previous);
      showToast("Couldn't save that setting", "error");
    }
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll stop getting job alerts on this phone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          if (collectorId && online) await setCollectorOnline(collectorId, false);
          if (profile) await unregisterPushNotifications(profile.id);
          await signOut(supabase);
          router.replace("/(auth)/login");
        }
      }
    ]);
  }

  const rating = Number(collector?.avg_rating ?? 0);
  const pushOn = hasRemotePush();
  const version = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Profile" />

      <Appear>
        <ProfileHero
          name={profile?.full_name ?? ""}
          subtitle={profile?.address?.city ? `Works in ${profile.address.city}` : email}
          avatarUri={avatarUri}
          onAvatarPress={profile ? changePhoto : undefined}
          uploading={uploading}
          onEdit={() => router.push("/edit-profile")}
          badges={
            <>
              {collector ? (
                <HeroBadge icon={collector.is_verified ? <BadgeCheck size={13} color={colors.white} /> : <Clock size={13} color={colors.white} />}>
                  {collector.is_verified ? "Verified" : "Awaiting verification"}
                </HeroBadge>
              ) : null}
              {isAdmin ? <HeroBadge icon={<UsersRound size={13} color={colors.white} />}>Business admin</HeroBadge> : null}
            </>
          }
          stats={
            collector
              ? [
                  { label: "Pickups", value: totals.completed },
                  { label: "Rating", value: rating, format: (value) => (rating > 0 ? value.toFixed(1) : "New") },
                  { label: "Earned", value: totals.earned, format: compactGhs }
                ]
              : []
          }
        />
      </Appear>

      {collector ? (
        <Appear index={1}>
          <View className="mt-5 flex-row items-center gap-3 rounded-3xl border border-stone-200/70 bg-white px-4 py-3.5 dark:border-stone-800 dark:bg-stone-900">
            <PulseDot color={online ? "#10B981" : "#A8A29E"} active={online} />
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-stone-900 dark:text-stone-50">{online ? "Online" : "Offline"}</Text>
              <Text className="text-[13px] text-stone-500 dark:text-stone-400">
                {online ? "You're getting new requests" : "Go online to get requests"}
              </Text>
            </View>
            <Switch
              value={online}
              onValueChange={(value) => void toggleOnline(value)}
              trackColor={{ true: colors.brand, false: "#D6D3D1" }}
              accessibilityLabel="Online"
            />
          </View>
        </Appear>
      ) : null}

      <Appear index={2}>
        <SettingsGroup title="Work">
          {collector ? (
            <ListRow icon={Wallet} title="Your rate" value={collector.per_kg_rate ? `${ghs(collector.per_kg_rate)} / kg` : "Set by business"} />
          ) : null}
          <ListRow
            icon={MapPin}
            iconTone="info"
            title="Service area"
            value={profile?.address?.city || "Not set"}
            onPress={() => router.push("/edit-profile")}
          />
          {collector && totals.kg > 0 ? <ListRow icon={Recycle} title="Waste collected" value={`${Math.round(totals.kg).toLocaleString()} kg`} /> : null}
          {isAdmin ? <ListRow icon={UsersRound} title="Team" subtitle="Members, invites and jobs" onPress={() => router.push("/(tabs)/team")} /> : null}
        </SettingsGroup>
      </Appear>

      {collector ? (
        <Appear index={3}>
          <SettingsGroup title="Recent reviews">
            {reviews.length === 0 ? (
              <View className="items-center py-6">
                <RatingStars value={0} size={20} />
                <Text className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">Reviews from residents show up here.</Text>
              </View>
            ) : (
              reviews.map((review) => (
                <View key={review.id} className="py-3.5">
                  <View className="flex-row items-center justify-between">
                    <RatingStars value={review.rating} size={14} />
                    <Text className="text-[12px] text-stone-400 dark:text-stone-500">{timeAgo(review.created_at)}</Text>
                  </View>
                  {review.review ? (
                    <Text className="mt-1.5 text-[14px] leading-5 text-stone-700 dark:text-stone-200">{review.review}</Text>
                  ) : null}
                </View>
              ))
            )}
          </SettingsGroup>
        </Appear>
      ) : null}

      <Appear index={4}>
        <SettingsGroup
          title="Notifications"
          footer={pushOn ? undefined : "Push is off on this phone, so job alerts show inside the app only."}
        >
          <SwitchRow
            icon={BellRing}
            title="Job alerts"
            subtitle="New requests and job updates"
            value={prefs.status_updates !== false}
            onValueChange={(value) => void setPref("status_updates", value)}
          />
          {pushOn ? null : (
            <ListRow
              icon={Smartphone}
              iconTone="warning"
              title="Turn on push"
              subtitle="Open Settings to allow notifications"
              onPress={() => void Linking.openSettings()}
            />
          )}
        </SettingsGroup>
      </Appear>

      <Appear index={5}>
        <SettingsGroup title="Account">
          <ListRow icon={Mail} iconTone="neutral" title="Email" value={email || "—"} />
          <ListRow icon={Phone} iconTone="neutral" title="Phone" value={profile?.phone ?? "—"} />
          <ListRow icon={CircleHelp} iconTone="info" title="Help and FAQ" onPress={() => router.push("/help")} />
        </SettingsGroup>
      </Appear>

      <Appear index={6}>
        <SettingsGroup>
          <ListRow icon={LogOut} title="Sign out" destructive onPress={confirmSignOut} />
        </SettingsGroup>
        <Text className="mb-2 mt-6 text-center text-[12px] text-stone-400 dark:text-stone-500">Borlaman Collector {version}</Text>
      </Appear>
    </Screen>
  );
}
