import { getProfile, normalizePhone, updateProfile, type Profile } from "@borlaman/shared";
import { Appear, Banner, Button, Card, Input, Screen, ScreenHeader, showToast } from "@borlaman/ui";
import { router } from "expo-router";
import { MapPin, Phone, User } from "lucide-react-native";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Field = "name" | "phone" | "area";

export default function EditCollectorProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saveError, setSaveError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: existing } = await getProfile(supabase, data.user.id);
      if (!existing) return;
      const next = existing as Profile;
      setProfile(next);
      setFullName(next.full_name ?? "");
      setPhone(next.phone ?? "");
      setArea(next.address?.city ?? "");
    });
  }, []);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  }

  const dirty =
    profile !== null &&
    (fullName.trim() !== (profile.full_name ?? "") ||
      phone.trim() !== (profile.phone ?? "") ||
      area.trim() !== (profile.address?.city ?? ""));

  async function save() {
    if (!profile) return;
    const normalized = normalizePhone(phone);
    const nextErrors: Partial<Record<Field, string>> = {};
    if (fullName.trim().length < 2) nextErrors.name = "Enter your full name.";
    if (!normalized) nextErrors.phone = "Enter a valid number, e.g. 024 123 4567.";
    if (!area.trim()) nextErrors.area = "Enter the area you work in.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !normalized) return;

    setSaveError(undefined);
    setSaving(true);
    const { error } = await updateProfile(supabase, profile.id, {
      full_name: fullName.trim(),
      phone: normalized,
      address: { ...(profile.address ?? {}), city: area.trim() }
    });
    setSaving(false);
    if (error) return setSaveError(error.message);
    showToast("Profile saved");
    goBack();
  }

  return (
    <Screen
      keyboard
      footer={
        <Button size="lg" loading={saving} disabled={!dirty} onPress={save}>
          Save
        </Button>
      }
    >
      <ScreenHeader title="Edit profile" onBack={goBack} />
      <Appear>
        <Card className="gap-4">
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
        </Card>
      </Appear>
      {saveError ? <Banner tone="danger" body={saveError} className="mt-4" /> : null}
    </Screen>
  );
}
