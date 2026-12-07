import { getProfile, normalizePhone, signOut, updateProfile, type Profile } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { MapPin, Phone } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { supabase } from "../../lib/supabase";
import { notifyProfileUpdated } from "../../lib/useAuthGate";

export default function CollectorProfileCompletionScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [phone, setPhone] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [errors, setErrors] = useState<{ phone?: string; area?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: existing } = await getProfile(supabase, data.user.id);
      if (!existing) return;
      setProfile(existing as Profile);
      if (existing.phone) setPhone(existing.phone);
      if (existing.address?.city) setServiceArea(existing.address.city);
    });
  }, []);

  async function handleSave() {
    const normalized = normalizePhone(phone);
    const next: typeof errors = {};
    if (!normalized) next.phone = "Enter a valid phone number, e.g. 024 123 4567.";
    if (!serviceArea.trim()) next.area = "Enter the area you collect in.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setErrors({ form: "Your session has ended. Please sign in again." });
      return;
    }

    setSaving(true);
    const { error: saveError } = await updateProfile(supabase, data.user.id, {
      phone: normalized ?? phone.trim(),
      address: { ...(profile?.address ?? {}), city: serviceArea.trim() }
    });
    setSaving(false);

    if (saveError) setErrors({ form: saveError.message });
    else notifyProfileUpdated();
  }

  return (
    <AuthShell
      eyebrow="Borlaman Collector"
      title={profile?.full_name ? `Welcome, ${profile.full_name.split(" ")[0]}` : "Set up your profile"}
      subtitle="Residents call this number on pickup day, and we use your area to match you with jobs."
      footer={
        <Button variant="ghost" onPress={() => void signOut(supabase).then(() => router.replace("/(auth)/login"))}>
          Sign out
        </Button>
      }
    >
      <Input
        label="Phone"
        icon={Phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="024 123 4567"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
      />
      <Input
        label="Main service area"
        icon={MapPin}
        placeholder="e.g. East Legon"
        value={serviceArea}
        onChangeText={setServiceArea}
        error={errors.area}
      />
      {errors.form ? <Text className="text-sm text-rose-600 dark:text-rose-300">{errors.form}</Text> : null}
      <Button size="lg" loading={saving} onPress={handleSave}>
        Save and continue
      </Button>
    </AuthShell>
  );
}
