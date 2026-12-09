import { signInWithPhone } from "@borlaman/shared";
import { Appear, Banner, Button, colors, FadeView, haptic, shadow } from "@borlaman/ui";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowRight, Lock, Recycle, Sparkles } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GoogleLogo } from "../../components/GoogleLogo";
import { PhoneField } from "../../components/PhoneField";
import { friendlyAuthError, type FriendlyError } from "../../lib/authErrors";
import { countryByIso, DEFAULT_COUNTRY_ISO } from "../../lib/countries";
import { continueWithGoogle } from "../../lib/googleAuth";
import { checkPhone } from "../../lib/phone";
import { supabase } from "../../lib/supabase";

/** One screen for signing in and signing up: a phone number checked by SMS code, or Google. */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [country, setCountry] = useState(() => countryByIso(DEFAULT_COUNTRY_ISO));
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string>();
  const [problem, setProblem] = useState<FriendlyError>();
  const [sending, setSending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Keep the phone field and button in view above the keyboard.
  useEffect(() => {
    const listener = Keyboard.addListener("keyboardDidShow", () => scroll.current?.scrollToEnd({ animated: true }));
    return () => listener.remove();
  }, []);

  async function handleSendCode() {
    const checked = checkPhone(phone, country);
    if (!checked.ok) {
      haptic("warning");
      setPhoneError(checked.message);
      return;
    }

    Keyboard.dismiss();
    setPhoneError(undefined);
    setProblem(undefined);
    setSending(true);
    const { error } = await signInWithPhone(supabase, checked.e164, { role: "client" }).catch((caught: Error) => ({ error: caught }));
    setSending(false);

    if (error) {
      haptic("warning");
      setProblem(friendlyAuthError(error, "send-code"));
      return;
    }

    router.push({ pathname: "/(auth)/phone-verify", params: { phone: checked.e164 } });
  }

  async function handleGoogle() {
    Keyboard.dismiss();
    setProblem(undefined);
    setPhoneError(undefined);
    setGoogleBusy(true);
    const result = await continueWithGoogle().catch((caught: Error) => ({ status: "error" as const, ...friendlyAuthError(caught, "google") }));
    setGoogleBusy(false);
    if (result.status === "error") {
      haptic("warning");
      setProblem({ title: result.title, message: result.message });
    }
    // When signed in, the auth gate moves on to profile completion or the app.
  }

  const busy = sending || googleBusy;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-[#F7F7F5] dark:bg-stone-950">
      <StatusBar style="auto" />
      <ScrollView
        ref={scroll}
        contentContainerClassName="flex-grow px-6"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Appear>
          <View className="flex-row items-center gap-2.5">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-emerald-700" style={shadow.raised}>
              <Recycle size={20} color={colors.white} />
            </View>
            <Text className="text-lg font-bold tracking-tight text-stone-900 dark:text-stone-50">Borlaman</Text>
          </View>

          <Text className="mt-10 text-[34px] font-bold leading-[40px] tracking-tight text-stone-900 dark:text-stone-50">
            Welcome to{"\n"}cleaner streets
          </Text>
          <Text className="mt-3 text-base leading-6 text-stone-500 dark:text-stone-400">
            Sign in or create an account with your phone number. It takes less than a minute.
          </Text>
        </Appear>

        {problem ? (
          <FadeView className="mt-6">
            <Banner tone="danger" title={problem.title} body={problem.message} />
          </FadeView>
        ) : null}

        <Appear index={1} className="mt-7">
          <View className="gap-4 rounded-3xl border border-stone-200/70 bg-white p-5 dark:border-stone-800 dark:bg-stone-900" style={shadow.card}>
            <PhoneField
              label="Phone number"
              placeholder={country.iso === "GH" ? "24 123 4567" : "Phone number"}
              country={country}
              onCountryChange={(next) => {
                setCountry(next);
                if (phoneError) setPhoneError(undefined);
              }}
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                if (phoneError) setPhoneError(undefined);
              }}
              onSubmitEditing={() => void handleSendCode()}
              returnKeyType="send"
              error={phoneError}
              hint="We'll text you a 6-digit code to confirm it's you."
            />
            <Button size="lg" iconRight={ArrowRight} loading={sending} disabled={googleBusy} onPress={() => void handleSendCode()}>
              Continue
            </Button>

            <View className="flex-row items-center gap-3 py-1">
              <View className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
              <Text className="text-[13px] font-medium uppercase tracking-wider text-stone-400">or</Text>
              <View className="h-px flex-1 bg-stone-200 dark:bg-stone-800" />
            </View>

            <Button size="lg" variant="outline" icon={GoogleLogo} loading={googleBusy} disabled={sending} onPress={() => void handleGoogle()}>
              Continue with Google
            </Button>
          </View>
        </Appear>

        <Appear index={2} className="mt-auto gap-4 pt-8">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => router.push("/(auth)/welcome")}
            className="flex-row items-center justify-center gap-2 self-center rounded-full px-4 py-2 active:bg-stone-200/60 dark:active:bg-stone-800"
          >
            <Sparkles size={16} color={colors.brand} />
            <Text className="text-[15px] font-semibold text-emerald-700 dark:text-emerald-300">New here? See how Borlaman works</Text>
          </Pressable>
          <View className="flex-row items-start justify-center gap-2 px-2">
            <Lock size={14} color={colors.textSubtle} style={{ marginTop: 3 }} />
            <Text className="flex-1 text-[13px] leading-5 text-stone-500 dark:text-stone-400">
              Your number is only used to sign you in and so your collector can call you on pickup day. We never share it.
            </Text>
          </View>
        </Appear>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
