import { acceptInvite, signUp } from "@borlaman/shared";
import { AuthShell, Button, Caption, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { KeyRound, Lock, Mail, UserRound } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorSignUpScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; code?: string; form?: string }>({});

  async function handleSignUp() {
    const next: typeof errors = {};
    if (fullName.trim().length < 2) next.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    if (inviteCode.trim() && !/^[0-9A-Fa-f]{10}$/.test(inviteCode.trim())) next.code = "The code is 10 letters and numbers.";
    setErrors(next);
    if (Object.keys(next).length) return;

    if (inviteCode.trim()) {
      // An invite from a business admin: the account is created confirmed and
      // already verified, then signed in. The auth gate takes it from there.
      setLoading(true);
      try {
        await acceptInvite(supabase, { email, code: inviteCode, password, fullName });
      } catch (error) {
        setErrors({ form: error instanceof Error ? error.message : "Could not use this invite." });
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    const { data, error } = await signUp(supabase, { email: email.trim(), password, fullName: fullName.trim(), role: "collector" });
    setLoading(false);

    if (error) {
      setErrors({ form: error.message });
      return;
    }

    if (!data.session) {
      // Email confirmation is on: there's no session until the link is opened.
      Alert.alert("Confirm your email", `We sent a link to ${email.trim()}. Open it, then sign in to finish your profile.`);
      router.replace("/(auth)/login");
    }
    // With a session, the auth gate takes the new account to profile completion.
  }

  return (
    <AuthShell
      eyebrow="Borlaman Collector"
      title="Start collecting"
      subtitle="Create your account. Your business verifies you before jobs appear."
      footer={
        <View className="flex-row justify-center gap-1">
          <Caption>Already registered?</Caption>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace("/(auth)/login")}>
            <Text className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">Sign in</Text>
          </Pressable>
        </View>
      }
    >
      <Input label="Full name" icon={UserRound} autoComplete="name" value={fullName} onChangeText={setFullName} error={errors.name} />
      <Input
        label="Email"
        icon={Mail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
      />
      <Input
        label="Password"
        icon={Lock}
        secureTextEntry
        autoComplete="new-password"
        hint="At least 8 characters."
        value={password}
        onChangeText={setPassword}
        error={errors.password}
      />
      <Input
        label="Invite code (optional)"
        icon={KeyRound}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={10}
        hint="From your business admin. With a code you're verified straight away."
        value={inviteCode}
        onChangeText={(value) => setInviteCode(value.replace(/[^0-9a-f]/gi, "").toUpperCase())}
        error={errors.code}
      />
      {errors.form ? <Text className="text-sm text-rose-600 dark:text-rose-300">{errors.form}</Text> : null}
      <Button size="lg" loading={loading} onPress={handleSignUp}>
        Create account
      </Button>
    </AuthShell>
  );
}
