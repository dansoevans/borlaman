import { updateProfile } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorProfileCompletionScreen() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceArea, setServiceArea] = useState("");

  async function handleSave() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;

    const { error } = await updateProfile(supabase, data.user.id, {
      full_name: fullName,
      phone,
      address: { city: serviceArea }
    });

    if (error) Alert.alert("Profile update failed", error.message);
    else router.replace("/(tabs)");
  }

  return (
    <AuthShell title="Complete profile" subtitle="Add the details clients and admins will see.">
      <Input label="Full name" value={fullName} onChangeText={setFullName} />
      <Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Input label="Primary service area" value={serviceArea} onChangeText={setServiceArea} />
      <Button onPress={handleSave}>Save profile</Button>
    </AuthShell>
  );
}
