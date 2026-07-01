import { updateProfile } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { supabase } from "../../lib/supabase";

export default function ProfileCompletionScreen() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  async function handleSave() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;

    const { error } = await updateProfile(supabase, data.user.id, {
      full_name: fullName,
      phone,
      address: { street: address }
    });

    if (error) Alert.alert("Profile update failed", error.message);
    else router.replace("/(tabs)");
  }

  return (
    <AuthShell title="Complete profile" subtitle="Add the details collectors need for pickup.">
      <Input label="Full name" value={fullName} onChangeText={setFullName} />
      <Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Input label="Pickup address" value={address} onChangeText={setAddress} />
      <Button onPress={handleSave}>Save profile</Button>
    </AuthShell>
  );
}
