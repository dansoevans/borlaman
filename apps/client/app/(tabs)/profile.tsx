import { getProfile, signOut, updateProfile, type NotificationPrefs, type Profile, type RequestStatus } from "@borlaman/shared";
import {
  Appear,
  Card,
  HeroBadge,
  ListRow,
  ProfileHero,
  ProgressBar,
  Screen,
  ScreenHeader,
  SettingsGroup,
  SwitchRow,
  colors,
  showToast
} from "@borlaman/ui";
import Constants from "expo-constants";
import { router, useFocusEffect } from "expo-router";
import {
  BadgeCheck,
  BellRing,
  CalendarDays,
  CircleHelp,
  Leaf,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Share2,
  ShieldCheck,
  Smartphone
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Alert, Linking, Share, Text, View } from "react-native";
import { pickAvatar, saveAvatar } from "../../lib/avatar";
import { PLACEHOLDER_NAME } from "../../lib/profile";
import { hasRemotePush, unregisterPushNotifications } from "../../lib/push";
import { supabase } from "../../lib/supabase";

interface RequestSummary {
  status: RequestStatus;
  final_price: number | null;
  estimated_price: number | null;
  weight_kg: number | null;
}

// Impact levels, by completed pickups.
const levels = [
  { at: 0, name: "New neighbour" },
  { at: 1, name: "Green starter" },
  { at: 5, name: "Clean streets" },
  { at: 10, name: "Eco champion" },
  { at: 25, name: "Borla hero" },
  { at: 50, name: "Legend" }
];

function levelFor(completed: number) {
  const index = levels.reduce((found, level, i) => (completed >= level.at ? i : found), 0);
  const current = levels[index]!;
  const next = levels[index + 1] ?? null;
  const progress = next ? (completed - current.at) / (next.at - current.at) : 1;
  return { current, next, progress };
}

const compactGhs = (value: number) => `GH₵${Math.round(value).toLocaleString()}`;

function memberSince(createdAt: string | undefined) {
  if (!createdAt) return null;
  return new Date(createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const [{ data: existing }, { data: rows }] = await Promise.all([
      getProfile(supabase, data.user.id),
      supabase.from("requests").select("status, final_price, estimated_price, weight_kg").eq("client_id", data.user.id)
    ]);
    if (existing) setProfile(existing as Profile);
    setRequests((rows ?? []) as RequestSummary[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const stats = useMemo(() => {
    const completed = requests.filter((request) => request.status === "completed");
    return {
      completed: completed.length,
      spent: completed.reduce((sum, request) => sum + Number(request.final_price ?? request.estimated_price ?? 0), 0),
      kg: completed.reduce((sum, request) => sum + Number(request.weight_kg ?? 0), 0)
    };
  }, [requests]);

  const name = profile?.full_name && profile.full_name !== PLACEHOLDER_NAME ? profile.full_name : "";
  const prefs: NotificationPrefs = profile?.notification_prefs ?? {};
  const level = levelFor(stats.completed);
  const pushOn = hasRemotePush();
  const since = memberSince(profile?.created_at);
  const version = Constants.expoConfig?.version ?? "1.0.0";

  async function changePhoto() {
    if (!profile) return;
    try {
      const asset = await pickAvatar();
      if (!asset) return;
      setUploading(true);
      const { data, error } = await saveAvatar(profile.id, asset);
      if (error || !data) throw error ?? new Error("Upload failed");
      setProfile({ ...profile, avatar_url: data.publicUrl });
      showToast("Photo updated");
    } catch (error) {
      showToast(error instanceof Error && error.message.startsWith("Allow") ? error.message : "Couldn't update your photo", "error");
    } finally {
      setUploading(false);
    }
  }

  async function setPref(key: keyof NotificationPrefs, value: boolean) {
    if (!profile) return;
    const previous = profile;
    const nextPrefs = { ...prefs, [key]: value };
    setProfile({ ...profile, notification_prefs: nextPrefs });
    const { error } = await updateProfile(supabase, profile.id, { notification_prefs: nextPrefs });
    if (error) {
      setProfile(previous);
      showToast("Couldn't save that setting", "error");
    }
  }

  function shareApp() {
    void Share.share({ message: "I book my rubbish pickups on Borlaman: pick a time, track the collector, pay on the app. Give it a try." });
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll need a new SMS code to sign back in.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          if (profile) await unregisterPushNotifications(profile.id);
          await signOut(supabase);
          router.replace("/(auth)/login");
        }
      }
    ]);
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Profile" />

      <Appear>
        <ProfileHero
          name={name}
          subtitle={profile?.phone ?? null}
          avatarUri={profile?.avatar_url ?? null}
          onAvatarPress={profile ? changePhoto : undefined}
          uploading={uploading}
          onEdit={() => router.push("/edit-profile")}
          badges={
            <>
              {profile?.phone_verified ? <HeroBadge icon={<BadgeCheck size={13} color={colors.white} />}>Verified</HeroBadge> : null}
              {since ? <HeroBadge icon={<CalendarDays size={13} color={colors.white} />}>{`Since ${since}`}</HeroBadge> : null}
            </>
          }
          stats={[
            { label: "Pickups", value: stats.completed },
            { label: "Spent", value: stats.spent, format: compactGhs },
            { label: "Collected", value: stats.kg, format: (kg) => `${Math.round(kg)} kg` }
          ]}
        />
      </Appear>

      <Appear index={1}>
        <Card tone="tint" className="mt-5">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700">
              <Leaf size={22} color={colors.white} />
            </View>
            <View className="flex-1">
              <Text className="text-[12px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Your impact
              </Text>
              <Text className="text-lg font-bold text-stone-900 dark:text-stone-50">{level.current.name}</Text>
            </View>
          </View>
          <ProgressBar progress={level.progress} className="mt-4" />
          <Text className="mt-2 text-[13px] text-stone-600 dark:text-stone-300">
            {level.next
              ? `${level.next.at - stats.completed} more ${level.next.at - stats.completed === 1 ? "pickup" : "pickups"} to ${level.next.name}`
              : "Top level. Thank you for keeping your street clean."}
          </Text>
        </Card>
      </Appear>

      <Appear index={2}>
        <SettingsGroup title="Pickup address">
          <ListRow
            icon={MapPin}
            title={profile?.address?.street || "Add your address"}
            subtitle={profile?.address?.lat ? "Pinned on the map" : "Collectors use this to find you"}
            onPress={() => router.push("/edit-profile")}
          />
          <ListRow icon={Phone} iconTone="info" title="Phone number" value={profile?.phone ?? "—"} />
        </SettingsGroup>
      </Appear>

      <Appear index={3}>
        <SettingsGroup
          title="Notifications"
          footer={pushOn ? undefined : "Push is off on this phone, so you'll see alerts inside the app only."}
        >
          <SwitchRow
            icon={BellRing}
            title="Pickup updates"
            subtitle="Accepted, on the way, arrived"
            value={prefs.status_updates !== false}
            onValueChange={(value) => void setPref("status_updates", value)}
          />
          <SwitchRow
            icon={Megaphone}
            title="Offers and news"
            value={prefs.promotions !== false}
            onValueChange={(value) => void setPref("promotions", value)}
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

      <Appear index={4}>
        <SettingsGroup title="Support">
          <ListRow icon={CircleHelp} iconTone="info" title="Help and FAQ" onPress={() => router.push("/help")} />
          <ListRow icon={Share2} title="Tell a neighbour" onPress={shareApp} />
          <ListRow
            icon={ShieldCheck}
            iconTone="neutral"
            title="Privacy"
            subtitle="Collectors see your address and phone only for pickups they take."
          />
        </SettingsGroup>
      </Appear>

      <Appear index={5}>
        <SettingsGroup>
          <ListRow icon={LogOut} title="Sign out" destructive onPress={confirmSignOut} />
        </SettingsGroup>
        <Text className="mb-2 mt-6 text-center text-[12px] text-stone-400 dark:text-stone-500">Borlaman {version}</Text>
      </Appear>
    </Screen>
  );
}
