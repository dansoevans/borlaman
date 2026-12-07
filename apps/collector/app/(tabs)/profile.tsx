import { normalizePhone, signOut, updateProfile, type Profile } from "@borlaman/shared";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Input,
  ListRow,
  RatingStars,
  Screen,
  ScreenHeader,
  SectionHeader
} from "@borlaman/ui";
import { router } from "expo-router";
import { Bell, LogOut, MapPin, Phone, User, Wallet } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useCollectorContext } from "../../lib/collector";
import { ghs } from "../../lib/format";
import { hasRemotePush, unregisterPushNotifications } from "../../lib/push";
import { supabase } from "../../lib/supabase";

type Field = "name" | "phone" | "area";

export default function CollectorProfileScreen() {
  const { profile, email, collector, isAdmin, loaded, reload } = useCollectorContext();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setArea(profile.address?.city ?? "");
  }, [profile]);

  const dirty =
    profile !== null &&
    (fullName.trim() !== (profile.full_name ?? "") ||
      phone.trim() !== (profile.phone ?? "") ||
      area.trim() !== (profile.address?.city ?? ""));

  async function handleSave() {
    if (!profile) return;
    const normalized = normalizePhone(phone);
    const nextErrors: Partial<Record<Field, string>> = {};
    if (fullName.trim().length < 2) nextErrors.name = "Enter your full name.";
    if (!normalized) nextErrors.phone = "Enter a valid number, e.g. 024 123 4567.";
    if (!area.trim()) nextErrors.area = "Enter the area you work in.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !normalized) return;

    setSaveError(null);
    setSaving(true);
    const { data, error } = await updateProfile(supabase, profile.id, {
      full_name: fullName.trim(),
      phone: normalized,
      address: { ...(profile.address ?? {}), city: area.trim() }
    });
    setSaving(false);
    if (error) return setSaveError(error.message);
    if (data) setPhone((data as Profile).phone ?? normalized);
    void reload();
    Alert.alert("Saved", "Your profile is up to date.");
  }

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll stop getting job alerts on this phone.", [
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

  const rating = Number(collector?.avg_rating ?? 0);
  const roleLabel = isAdmin ? "Business admin" : "Collector";

  return (
    <Screen keyboard>
      <ScreenHeader title="Profile" />

      <Card className="mb-6">
        <View className="flex-row items-center gap-4">
          <Avatar name={fullName || "C"} uri={profile?.avatar_url ?? null} size={60} />
          <View className="flex-1">
            <Text className="text-lg font-bold text-stone-900 dark:text-stone-50" numberOfLines={1}>
              {fullName || (loaded ? "Your name" : " ")}
            </Text>
            <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={1}>
              {email}
            </Text>
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              {collector ? (
                <Badge tone={collector.is_verified ? "brand" : "warning"}>
                  {collector.is_verified ? "Verified" : "Not verified yet"}
                </Badge>
              ) : (
                <Badge tone="neutral">{roleLabel}</Badge>
              )}
              {collector && rating > 0 ? (
                <View className="flex-row items-center gap-1">
                  <RatingStars value={rating} size={14} />
                  <Text className="text-xs text-stone-500 dark:text-stone-400">{rating.toFixed(1)}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
        {collector ? (
          <>
            <Divider className="my-4" />
            <View className="flex-row">
              <View className="flex-1">
                <Text className="text-xs text-stone-500 dark:text-stone-400">Your rate</Text>
                <Text className="mt-0.5 font-semibold text-stone-900 dark:text-stone-50">
                  {collector.per_kg_rate ? `${ghs(collector.per_kg_rate)} / kg` : "Set by your business"}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-xs text-stone-500 dark:text-stone-400">Pickups done</Text>
                <Text className="mt-0.5 font-semibold text-stone-900 dark:text-stone-50">
                  {collector.total_completed ?? 0}
                </Text>
              </View>
            </View>
          </>
        ) : null}
      </Card>

      <SectionHeader title="Your details" />
      <Card className="mb-6 gap-4">
        <Input
          label="Full name"
          icon={User}
          autoComplete="name"
          value={fullName}
          onChangeText={setFullName}
          {...(errors.name ? { error: errors.name } : {})}
        />
        <Input
          label="Phone"
          icon={Phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          value={phone}
          onChangeText={setPhone}
          {...(errors.phone ? { error: errors.phone } : {})}
        />
        <Input
          label="Service area"
          icon={MapPin}
          placeholder="e.g. East Legon"
          value={area}
          onChangeText={setArea}
          {...(errors.area ? { error: errors.area } : {})}
        />
        {saveError ? <Text className="text-sm text-rose-600 dark:text-rose-300">{saveError}</Text> : null}
        <Button loading={saving} disabled={!dirty} onPress={handleSave}>
          Save changes
        </Button>
      </Card>

      <SectionHeader title="Settings" />
      <Card padded={false} className="mb-6 px-4">
        <ListRow
          icon={Bell}
          title="Notifications"
          value={hasRemotePush() ? "Push on" : "In-app alerts only"}
        />
        {collector ? (
          <>
            <Divider />
            <ListRow
              icon={Wallet}
              title="Earnings"
              subtitle="Today, this week and all time"
              onPress={() => router.push("/(tabs)")}
            />
          </>
        ) : null}
        <Divider />
        <ListRow icon={LogOut} title="Sign out" destructive onPress={confirmSignOut} />
      </Card>
    </Screen>
  );
}
