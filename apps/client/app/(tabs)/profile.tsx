import { getProfile, signOut, updateProfile, type Profile } from "@borlaman/shared";
import { Avatar, Badge, Banner, Button, Caption, Card, Divider, Input, ListRow, Screen, ScreenHeader, SectionHeader, Title } from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { BadgeCheck, BellRing, Home, LogOut, Phone, ShieldCheck, UserRound } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, View } from "react-native";
import { PLACEHOLDER_NAME } from "../../lib/profile";
import { hasRemotePush, unregisterPushNotifications } from "../../lib/push";
import { supabase } from "../../lib/supabase";

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { data: existing } = await getProfile(supabase, data.user.id);
    if (!existing) return;
    const next = existing as Profile;
    setProfile(next);
    setFullName(next.full_name === PLACEHOLDER_NAME ? "" : next.full_name);
    setAddress(next.address?.street ?? "");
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

  const savedName = profile?.full_name === PLACEHOLDER_NAME ? "" : (profile?.full_name ?? "");
  const dirty = profile !== null && (fullName.trim() !== savedName || address.trim() !== (profile.address?.street ?? ""));

  async function handleSave() {
    if (!profile) return;
    if (fullName.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!address.trim()) {
      setError("Enter your pickup address.");
      return;
    }

    setError(undefined);
    setSaved(false);
    setSaving(true);
    const { data, error: saveError } = await updateProfile(supabase, profile.id, {
      full_name: fullName.trim(),
      address: { ...(profile.address ?? {}), street: address.trim() }
    });
    setSaving(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }
    if (data) setProfile(data as Profile);
    setSaved(true);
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

  const pushOn = hasRemotePush();

  return (
    <Screen keyboard refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Profile" />

      <Card className="mb-6 flex-row items-center gap-4">
        <Avatar name={fullName || "B"} uri={profile?.avatar_url ?? null} size={60} />
        <View className="flex-1">
          <Title className="text-xl" numberOfLines={1}>
            {fullName || "Your name"}
          </Title>
          <Caption className="mt-0.5">{profile?.phone ?? "No phone number"}</Caption>
          {profile?.phone_verified ? (
            <Badge className="mt-2">
              <BadgeCheck size={13} color="#047857" />
              Verified
            </Badge>
          ) : null}
        </View>
      </Card>

      <SectionHeader title="Your details" />
      <Card className="mb-6 gap-4">
        <Input
          label="Full name"
          autoComplete="name"
          icon={UserRound}
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            setSaved(false);
          }}
        />
        <Input
          label="Pickup address"
          placeholder="House number, street, area"
          autoComplete="street-address"
          icon={Home}
          value={address}
          onChangeText={(text) => {
            setAddress(text);
            setSaved(false);
          }}
          error={error}
        />
        {saved ? <Banner tone="success" body="Your profile has been updated." /> : null}
        <Button loading={saving} disabled={!dirty} onPress={handleSave}>
          Save changes
        </Button>
      </Card>

      <SectionHeader title="Account" />
      <Card padded={false} className="mb-6">
        <ListRow
          className="px-5"
          icon={Phone}
          title="Phone number"
          subtitle="To change it, sign in with the new number."
          value={profile?.phone ?? "—"}
        />
        <Divider />
        <ListRow
          className="px-5"
          icon={BellRing}
          iconTone={pushOn ? "brand" : "neutral"}
          title="Notifications"
          subtitle={pushOn ? "Push notifications are on" : "In-app alerts only"}
          onPress={() => router.push("/(tabs)/notifications")}
        />
        <Divider />
        <ListRow className="px-5" icon={ShieldCheck} iconTone="info" title="Privacy" subtitle="Collectors only see your address and phone for pickups they take." />
      </Card>

      <Card padded={false}>
        <ListRow className="px-5" icon={LogOut} iconTone="danger" title="Sign out" destructive onPress={confirmSignOut} />
      </Card>
    </Screen>
  );
}
