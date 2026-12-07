import { getProfile, signOut, updateProfile, type Profile } from "@borlaman/shared";
import { AuthShell, Badge, Button, Card, Caption, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { BadgeCheck, Home, UserRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { PLACEHOLDER_NAME } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import { notifyProfileUpdated } from "../../lib/useAuthGate";

export default function ProfileCompletionScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: existing } = await getProfile(supabase, data.user.id);
      if (!existing) return;
      setProfile(existing as Profile);
      if (existing.full_name && existing.full_name !== PLACEHOLDER_NAME) setFullName(existing.full_name);
      if (existing.address?.street) setAddress(existing.address.street);
    });
  }, []);

  async function handleSave() {
    if (fullName.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!address.trim()) {
      setError("Enter your pickup address.");
      return;
    }

    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setError("Your session has ended. Please sign in again.");
      return;
    }

    setError(undefined);
    setSaving(true);
    const { error: saveError } = await updateProfile(supabase, data.user.id, {
      full_name: fullName.trim(),
      address: { ...(profile?.address ?? {}), street: address.trim() }
    });
    setSaving(false);

    if (saveError) setError(saveError.message);
    else notifyProfileUpdated();
  }

  return (
    <AuthShell
      title="Almost there"
      subtitle="Tell us who you are and where to collect. You can change this later."
      footer={
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut(supabase).then(() => router.replace("/(auth)/login"))}
          hitSlop={12}
        >
          <Text className="text-center text-sm font-semibold text-stone-500 dark:text-stone-400">Sign out</Text>
        </Pressable>
      }
    >
      {profile?.phone ? (
        <Card tone="tint" className="flex-row items-center justify-between">
          <View>
            <Caption>Signed in as</Caption>
            <Text className="mt-0.5 text-base font-semibold text-stone-900 dark:text-stone-50">{profile.phone}</Text>
          </View>
          {profile.phone_verified ? (
            <Badge>
              <BadgeCheck size={14} color="#047857" />
              Verified
            </Badge>
          ) : null}
        </Card>
      ) : null}
      <Input label="Full name" placeholder="Ama Mensah" autoComplete="name" icon={UserRound} value={fullName} onChangeText={setFullName} />
      <Input
        label="Pickup address"
        placeholder="House number, street, area"
        autoComplete="street-address"
        icon={Home}
        value={address}
        onChangeText={setAddress}
        error={error}
      />
      <Button size="lg" className="mt-2" loading={saving} onPress={handleSave}>
        Continue
      </Button>
    </AuthShell>
  );
}
