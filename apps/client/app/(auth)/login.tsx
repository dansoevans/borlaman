import { signIn, signInWithApple, signInWithGoogle, signInWithPhone } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { Link, router } from "expo-router";
import { Smartphone } from "lucide-react-native";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setLoading(true);
    const { error } = await signIn(supabase, email, password);
    setLoading(false);

    if (error) {
      Alert.alert("Sign in failed", error.message);
      return;
    }

    router.replace("/(tabs)");
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to schedule and track your pickups.">
      <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input label="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <Link href="/(auth)/forgot-password" className="self-end text-sm font-semibold text-emerald-700">
        Forgot password?
      </Link>
      <Button loading={loading} onPress={handleLogin}>
        Sign in
      </Button>
      <View className="my-2 h-px bg-stone-200 dark:bg-slate-700" />
      <View className="flex-row gap-3">
        <Button className="flex-1" variant="secondary" onPress={() => signInWithGoogle(supabase)}>
          Google
        </Button>
        <Button className="flex-1" variant="secondary" onPress={() => signInWithApple(supabase)}>
          Apple
        </Button>
        <Button className="flex-1" variant="secondary" icon={Smartphone} onPress={() => signInWithPhone(supabase, "")}>
          Phone
        </Button>
      </View>
      <Text className="text-center text-stone-600 dark:text-slate-400">
        New to Borlaman? <Link href="/(auth)/signup" className="font-semibold text-emerald-700">Create account</Link>
      </Text>
    </AuthShell>
  );
}
