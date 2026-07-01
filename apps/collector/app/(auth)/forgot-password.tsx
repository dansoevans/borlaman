import { resetPassword } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { useState } from "react";
import { Alert } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorForgotPasswordScreen() {
  const [email, setEmail] = useState("");

  async function handleReset() {
    const { error } = await resetPassword(supabase, email);
    Alert.alert(error ? "Reset failed" : "Check your email", error?.message ?? "Password reset instructions are on the way.");
  }

  return (
    <AuthShell title="Reset password" subtitle="Enter your collector account email.">
      <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Button onPress={handleReset}>Send reset link</Button>
    </AuthShell>
  );
}
