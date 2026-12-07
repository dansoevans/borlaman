import { resetPassword } from "@borlaman/shared";
import { AuthShell, Banner, Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function CollectorForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  async function handleReset() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter the email you signed up with.");
      return;
    }
    setError(undefined);
    setLoading(true);
    const { error: resetError } = await resetPassword(supabase, email.trim());
    setLoading(false);
    if (resetError) setError(resetError.message);
    else setSent(true);
  }

  return (
    <AuthShell eyebrow="Borlaman Collector" title="Reset password" subtitle="We'll email you a link to set a new password.">
      {sent ? (
        <Banner tone="success" title="Check your email" body={`If ${email.trim()} has an account, a reset link is on its way.`} />
      ) : null}
      <Input
        label="Email"
        icon={Mail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        error={error}
      />
      <Button size="lg" loading={loading} onPress={handleReset}>
        {sent ? "Send again" : "Send reset link"}
      </Button>
      <Button variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"))}>
        Back to sign in
      </Button>
    </AuthShell>
  );
}
