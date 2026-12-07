import { signInWithPhone, verifyPhoneOtp } from "@borlaman/shared";
import { AuthShell, Button, Caption } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CodeInput } from "../../components/CodeInput";
import { supabase } from "../../lib/supabase";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function PhoneVerifyScreen() {
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (!phone) router.replace("/(auth)/login");
  }, [phone]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (code.length === CODE_LENGTH && !verifying) void handleVerify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function handleVerify() {
    if (code.length !== CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`);
      return;
    }

    setError(undefined);
    setVerifying(true);
    const { error: verifyError } = await verifyPhoneOtp(supabase, phone, code);
    setVerifying(false);

    if (verifyError) {
      setError(/expired|invalid/i.test(verifyError.message) ? "That code is wrong or has expired. Try again." : verifyError.message);
      setCode("");
    }
    // On success the auth gate moves on: to profile completion for a new
    // account, or straight to the app for one that's already set up.
  }

  async function handleResend() {
    setError(undefined);
    const { error: sendError } = await signInWithPhone(supabase, phone, { role: "client" });
    if (sendError) setError(sendError.message);
    else setCountdown(RESEND_SECONDS);
  }

  return (
    <AuthShell title="Enter your code" subtitle={`We texted a ${CODE_LENGTH}-digit code to ${phone}.`}>
      <CodeInput value={code} onChange={setCode} length={CODE_LENGTH} error={Boolean(error)} />
      {error ? <Text className="text-[13px] text-rose-600 dark:text-rose-300">{error}</Text> : null}
      <Button size="lg" loading={verifying} disabled={code.length !== CODE_LENGTH} onPress={handleVerify}>
        Verify
      </Button>
      <View className="flex-row items-center justify-between">
        {countdown > 0 ? (
          <Caption>Resend code in {countdown}s</Caption>
        ) : (
          <Pressable accessibilityRole="button" onPress={handleResend} hitSlop={12}>
            <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Resend code</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={12}>
          <Text className="text-sm font-semibold text-stone-600 dark:text-stone-300">Change number</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}
