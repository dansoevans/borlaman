import { verifyPhoneOtp } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorPhoneVerifyScreen() {
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");

  async function handleVerify() {
    const { error } = await verifyPhoneOtp(supabase, phone, token);
    if (error) Alert.alert("Verification failed", error.message);
    else router.replace("/(tabs)");
  }

  return (
    <AuthShell title="Verify phone" subtitle="Enter the SMS code sent to your phone.">
      <Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Input label="Code" keyboardType="number-pad" value={token} onChangeText={setToken} />
      <Button onPress={handleVerify}>Verify</Button>
    </AuthShell>
  );
}
