import { signUp } from "@borlaman/shared";
import { AuthShell, Button, Input } from "@borlaman/ui";
import { Link, router } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorSignUpScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    setLoading(true);
    const { error } = await signUp(supabase, { email, password, fullName, role: "collector" });
    setLoading(false);

    if (error) {
      Alert.alert("Sign up failed", error.message);
      return;
    }

    router.replace("/(auth)/profile-completion");
  }

  return (
    <AuthShell title="Join Borlaman" subtitle="Create your collector profile.">
      <Input label="Full name" value={fullName} onChangeText={setFullName} />
      <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input label="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <Button loading={loading} onPress={handleSignUp}>
        Create collector account
      </Button>
      <Text className="text-center text-stone-600 dark:text-slate-400">
        Already registered? <Link href="/(auth)/login" className="font-semibold text-emerald-700">Sign in</Link>
      </Text>
    </AuthShell>
  );
}
