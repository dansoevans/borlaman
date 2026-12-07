import { signIn } from "@borlaman/shared";
import { AuthShell, Button, Caption, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { Lock, Mail } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setError(undefined);
    setLoading(true);
    const { error: signInError } = await signIn(supabase, email.trim(), password);
    setLoading(false);
    // On success the auth gate routes to the dashboard (or profile setup).
    if (signInError) setError(signInError.message);
  }

  return (
    <AuthShell
      eyebrow="Borlaman Collector"
      title="Welcome back"
      subtitle="Sign in to see pickups near you and manage your jobs."
      footer={
        <View className="flex-row justify-center gap-1">
          <Caption>New collector?</Caption>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push("/(auth)/signup")}>
            <Text className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">Create an account</Text>
          </Pressable>
        </View>
      }
    >
      <Input
        label="Email"
        icon={Mail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
      />
      <Input
        label="Password"
        icon={Lock}
        secureTextEntry
        autoComplete="password"
        placeholder="Your password"
        value={password}
        onChangeText={setPassword}
        error={error}
        onSubmitEditing={handleLogin}
      />
      <Pressable accessibilityRole="link" className="self-end" hitSlop={8} onPress={() => router.push("/(auth)/forgot-password")}>
        <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Forgot password?</Text>
      </Pressable>
      <Button size="lg" loading={loading} onPress={handleLogin}>
        Sign in
      </Button>
    </AuthShell>
  );
}
