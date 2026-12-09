import { signInWithPhone, verifyPhoneOtp } from "@borlaman/shared";
import { AuthShell, Banner, Button, colors, FadeView, haptic } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CircleCheck, MessageSquareText, PencilLine, RotateCw } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { CodeInput } from "../../components/CodeInput";
import { friendlyAuthError, type FriendlyError } from "../../lib/authErrors";
import { formatPhone } from "../../lib/phone";
import { supabase } from "../../lib/supabase";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function PhoneVerifyScreen() {
  const { phone: phoneParam = "" } = useLocalSearchParams<{ phone: string }>();
  // A "+" in a link can arrive as a space; numbers are always stored as +….
  const phone = phoneParam.trim().replace(/^(\d)/, "+$1");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<FriendlyError>();
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!phone) router.replace("/(auth)/login");
  }, [phone]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (code.length === CODE_LENGTH && !verifying && !verified) void handleVerify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function handleVerify() {
    if (code.length !== CODE_LENGTH) {
      setProblem({ title: "Enter the full code", message: `The code has ${CODE_LENGTH} digits. Check your text messages.` });
      return;
    }

    setProblem(undefined);
    setVerifying(true);
    const { error } = await verifyPhoneOtp(supabase, phone, code).catch((caught: Error) => ({ error: caught }));
    setVerifying(false);

    if (error) {
      haptic("warning");
      setProblem(friendlyAuthError(error, "verify-code"));
      setCode("");
      return;
    }
    haptic("success");
    setVerified(true);
    // The auth gate moves on: to account setup for a new account, or straight
    // to the app for one that's already set up.
  }

  async function handleResend() {
    setProblem(undefined);
    setResending(true);
    const { error } = await signInWithPhone(supabase, phone, { role: "client" }).catch((caught: Error) => ({ error: caught }));
    setResending(false);
    if (error) {
      haptic("warning");
      setProblem(friendlyAuthError(error, "send-code"));
      return;
    }
    haptic("light");
    setCode("");
    setResent(true);
    setCountdown(RESEND_SECONDS);
  }

  return (
    <AuthShell
      icon={verified ? CircleCheck : MessageSquareText}
      onBack={() => router.back()}
      title={verified ? "You're verified" : "Enter your code"}
      subtitle={verified ? "Signing you in…" : `We sent a ${CODE_LENGTH}-digit code by SMS. It can take up to a minute to arrive.`}
    >
      <StatusBar style="auto" />

      <View className="flex-row items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900">
        <View>
          <Text className="text-[12px] font-medium uppercase tracking-wider text-stone-400">Sent to</Text>
          <Text className="mt-0.5 text-[17px] font-semibold tracking-wide text-stone-900 dark:text-stone-50">{formatPhone(phone)}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change phone number"
          onPress={() => router.back()}
          disabled={verifying || verified}
          hitSlop={8}
          className="flex-row items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 active:bg-emerald-100 dark:bg-emerald-950"
        >
          <PencilLine size={14} color={colors.brand} />
          <Text className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">Change</Text>
        </Pressable>
      </View>

      <CodeInput value={code} onChange={(next) => {
          setCode(next);
          setProblem(undefined);
        }} length={CODE_LENGTH} error={Boolean(problem)} />

      {problem ? (
        <FadeView>
          <Banner tone="danger" title={problem.title} body={problem.message} />
        </FadeView>
      ) : resent && countdown > 0 ? (
        <FadeView>
          <Banner tone="success" body={`A new code is on its way to ${formatPhone(phone)}.`} />
        </FadeView>
      ) : null}

      <Button size="lg" loading={verifying || verified} disabled={code.length !== CODE_LENGTH} onPress={() => void handleVerify()}>
        Verify and continue
      </Button>

      <View className="min-h-10 items-center justify-center">
        {resending ? (
          <ActivityIndicator color={colors.brand} />
        ) : countdown > 0 ? (
          <Text className="text-[14px] text-stone-500 dark:text-stone-400">
            Didn't get a code? Resend in <Text className="font-semibold text-stone-700 dark:text-stone-200">0:{String(countdown).padStart(2, "0")}</Text>
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleResend()}
            hitSlop={12}
            className="flex-row items-center gap-2 rounded-full px-4 py-2 active:bg-stone-200/60 dark:active:bg-stone-800"
          >
            <RotateCw size={15} color={colors.brand} />
            <Text className="text-[15px] font-semibold text-emerald-700 dark:text-emerald-300">Resend code</Text>
          </Pressable>
        )}
      </View>
    </AuthShell>
  );
}
