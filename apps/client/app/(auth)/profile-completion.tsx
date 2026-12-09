import { getProfile, signOut, updateProfile, type Profile } from "@borlaman/shared";
import { Appear, AuthShell, Avatar, Badge, Banner, Button, Caption, Card, colors, FadeView, haptic, Input, StepProgress } from "@borlaman/ui";
import * as Location from "expo-location";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowRight, BadgeCheck, Home, Landmark, LocateFixed, MapPin, PartyPopper, UserRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { GoogleLogo } from "../../components/GoogleLogo";
import { PhoneField } from "../../components/PhoneField";
import { friendlyAuthError, type FriendlyError } from "../../lib/authErrors";
import { countryByIso, DEFAULT_COUNTRY_ISO } from "../../lib/countries";
import { checkPhone, formatPhone } from "../../lib/phone";
import { PLACEHOLDER_NAME } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import { notifyProfileUpdated } from "../../lib/useAuthGate";

type Errors = Partial<Record<"name" | "phone" | "address", string | undefined>>;
type Step = "about" | "address" | "done";

/**
 * Account setup for new residents, in two short steps: who they are (and a
 * phone number, for Google sign-ups), then where to collect from.
 */
export default function ProfileCompletionScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [viaGoogle, setViaGoogle] = useState(false);
  const [step, setStep] = useState<Step>("about");
  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState(() => countryByIso(DEFAULT_COUNTRY_ISO));
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<FriendlyError>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setEmail(data.user.email ?? null);
      setViaGoogle(data.user.app_metadata.provider === "google" || Boolean(data.user.identities?.some((identity) => identity.provider === "google")));
      const { data: existing } = await getProfile(supabase, data.user.id);
      if (!existing) return;
      setProfile(existing as Profile);
      if (existing.full_name && existing.full_name !== PLACEHOLDER_NAME) setFullName(existing.full_name);
      if (existing.address?.street) setAddress(existing.address.street);
      if (existing.address?.landmark) setLandmark(existing.address.landmark);
    });
  }, []);

  // Phone sign-ups already have a verified number; Google sign-ups give us one here.
  const needsPhone = profile !== null && !profile.phone;
  const firstName = fullName.trim().split(/\s+/)[0];

  function continueToAddress() {
    const next: Errors = {};
    if (fullName.trim().length < 2) next.name = "Enter your name as you'd like your collector to see it.";
    if (needsPhone) {
      const checked = checkPhone(phone, country);
      if (!checked.ok) next.phone = checked.message;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      haptic("warning");
      return;
    }
    haptic("light");
    setStep("address");
  }

  async function useMyLocation() {
    setLocating(true);
    setErrors((current) => ({ ...current, address: undefined }));
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setErrors((current) => ({ ...current, address: "Location is off for Borlaman. Type your address instead, or allow location in Settings." }));
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const next = { lat: position.coords.latitude, lng: position.coords.longitude };
      setCoords(next);
      const [place] = await Location.reverseGeocodeAsync({ latitude: next.lat, longitude: next.lng });
      const line = [place?.name, place?.street, place?.district ?? place?.subregion, place?.city]
        .filter((part, index, all) => part && all.indexOf(part) === index)
        .join(", ");
      if (line) setAddress(line);
      haptic("success");
    } catch {
      setErrors((current) => ({ ...current, address: "We couldn't find your location. Type your address instead." }));
    } finally {
      setLocating(false);
    }
  }

  async function handleSave() {
    if (address.trim().length < 4) {
      haptic("warning");
      setErrors({ address: "Enter your house number, street or area so your collector can find you." });
      return;
    }
    setErrors({});
    setProblem(undefined);

    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setProblem({ title: "Your session ended", message: "Please sign in again to finish setting up." });
      return;
    }

    const checked = needsPhone ? checkPhone(phone, country) : null;
    setSaving(true);
    const { error } = await updateProfile(supabase, data.user.id, {
      full_name: fullName.trim(),
      ...(checked?.ok ? { phone: checked.e164 } : {}),
      address: {
        ...(profile?.address ?? {}),
        street: address.trim(),
        ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {})
      }
    }).catch((caught: Error) => ({ error: caught }));
    setSaving(false);

    if (error) {
      haptic("warning");
      setProblem(friendlyAuthError(error, "save-profile"));
      return;
    }

    haptic("success");
    setStep("done");
    // Give the welcome a moment before the app opens.
    setTimeout(notifyProfileUpdated, 1600);
  }

  if (step === "done") {
    return (
      <View className="flex-1 items-center justify-center bg-[#F7F7F5] px-8 dark:bg-stone-950">
        <StatusBar style="auto" />
        <Appear className="items-center">
          <View className="h-24 w-24 items-center justify-center rounded-[30px] bg-emerald-700">
            <PartyPopper size={44} color={colors.white} strokeWidth={1.75} />
          </View>
          <Text className="mt-8 text-center text-[30px] font-bold tracking-tight text-stone-900 dark:text-stone-50">
            {firstName ? `You're all set, ${firstName}!` : "You're all set!"}
          </Text>
          <Text className="mt-3 text-center text-base leading-6 text-stone-500 dark:text-stone-400">
            Your account is ready. Let's book your first pickup.
          </Text>
          <ActivityIndicator className="mt-8" color={colors.brand} />
        </Appear>
      </View>
    );
  }

  const accountLine = viaGoogle ? email : formatPhone(profile?.phone);
  const signOutLink = (
    <Pressable accessibilityRole="button" onPress={() => void signOut(supabase).then(() => router.replace("/(auth)/login"))} hitSlop={12}>
      <Text className="text-center text-sm font-semibold text-stone-500 dark:text-stone-400">Not you? Sign out</Text>
    </Pressable>
  );

  if (step === "address") {
    return (
      <AuthShell
        icon={MapPin}
        onBack={() => setStep("about")}
        title="Where should we collect?"
        subtitle="Your collector uses this to find you. You can save more places later."
        footer={signOutLink}
      >
        <StatusBar style="auto" />
        <StepProgress step={2} total={2} />
        <Caption>Step 2 of 2 · Pickup address</Caption>

        <Pressable
          accessibilityRole="button"
          onPress={() => void useMyLocation()}
          disabled={locating}
          className="flex-row items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 active:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950"
        >
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-emerald-900">
            {locating ? <ActivityIndicator color={colors.brand} /> : <LocateFixed size={20} color={colors.brand} />}
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-semibold text-emerald-900 dark:text-emerald-100">
              {coords ? "Location added" : "Use my current location"}
            </Text>
            <Text className="text-[13px] text-emerald-800/80 dark:text-emerald-200/80">
              {coords ? "Your collector will get a map pin." : "Fills in your address and drops a map pin."}
            </Text>
          </View>
          {coords ? <BadgeCheck size={20} color={colors.brand} /> : null}
        </Pressable>

        <Input
          label="Pickup address"
          placeholder="House number, street, area"
          autoComplete="street-address"
          textContentType="fullStreetAddress"
          icon={Home}
          value={address}
          onChangeText={(value) => {
            setAddress(value);
            if (errors.address) setErrors({});
          }}
          error={errors.address}
        />
        <Input
          label="Landmark (optional)"
          placeholder="e.g. Blue gate opposite the church"
          icon={Landmark}
          value={landmark}
          onChangeText={setLandmark}
          hint="Anything that helps your collector spot your home."
        />

        {problem ? (
          <FadeView>
            <Banner tone="danger" title={problem.title} body={problem.message} />
          </FadeView>
        ) : null}

        <Button size="lg" className="mt-1" loading={saving} onPress={() => void handleSave()}>
          Finish setup
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={UserRound}
      title={viaGoogle ? "Welcome to Borlaman" : "Let's set up your account"}
      subtitle="Two quick steps and you're ready to book your first pickup."
      footer={signOutLink}
    >
      <StatusBar style="auto" />
      <StepProgress step={1} total={2} />
      <Caption>Step 1 of 2 · About you</Caption>

      {profile && accountLine ? (
        <Card tone="tint" className="flex-row items-center gap-3">
          <Avatar name={fullName || accountLine} uri={profile.avatar_url} size={44} />
          <View className="flex-1">
            <Caption>Signed in as</Caption>
            <Text numberOfLines={1} className="mt-0.5 text-base font-semibold text-stone-900 dark:text-stone-50">
              {accountLine}
            </Text>
          </View>
          {viaGoogle ? (
            <Badge tone="neutral" className="self-center">
              <GoogleLogo size={13} />
              Google
            </Badge>
          ) : profile.phone_verified ? (
            <Badge className="self-center">
              <BadgeCheck size={14} color="#047857" />
              Verified
            </Badge>
          ) : null}
        </Card>
      ) : null}

      <Input
        label="Your name"
        placeholder="e.g. Ama Mensah"
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        icon={UserRound}
        value={fullName}
        onChangeText={(value) => {
          setFullName(value);
          if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
        }}
        error={errors.name}
        returnKeyType="next"
      />
      {needsPhone ? (
        <PhoneField
          label="Phone number"
          placeholder={country.iso === "GH" ? "24 123 4567" : "Phone number"}
          country={country}
          onCountryChange={setCountry}
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            if (errors.phone) setErrors((current) => ({ ...current, phone: undefined }));
          }}
          error={errors.phone}
          hint="Your collector calls this number on pickup day."
        />
      ) : null}

      <Button size="lg" className="mt-1" iconRight={ArrowRight} onPress={continueToAddress}>
        Continue
      </Button>
    </AuthShell>
  );
}
