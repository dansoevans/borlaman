import { normalizePhone, signInWithPhone } from "@borlaman/shared";
import { AuthShell, Button, Caption, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { ArrowRight, Phone } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { supabase } from "../../lib/supabase";

/** One screen for signing in and signing up: a new number gets an account once its code is verified. */
export default function LoginScreen() {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function handleSendCode() {
    const e164 = normalizePhone(phone);
    if (!e164) {
      setError("Enter a valid phone number, e.g. 024 123 4567.");
      return;
    }

    setError(undefined);
    setLoading(true);
    const { error: sendError } = await signInWithPhone(supabase, e164, { role: "client" });
    setLoading(false);

    if (sendError) {
      setError(sendError.message);
      return;
    }

    router.push({ pathname: "/(auth)/phone-verify", params: { phone: e164 } });
  }

  return (
    <AuthShell
      title="Clean streets start at your door"
      subtitle="Book waste pickups, follow your collector live and pay with mobile money or cash."
      footer={<Caption className="text-center">By continuing you agree to receive SMS codes for sign-in.</Caption>}
    >
      <Input
        label="Phone number"
        placeholder="024 123 4567"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        icon={Phone}
        hint="Numbers without a country code are treated as Ghana (+233)."
        value={phone}
        onChangeText={setPhone}
        onSubmitEditing={handleSendCode}
        error={error}
      />
      <View className="mt-2">
        <Button size="lg" iconRight={ArrowRight} loading={loading} onPress={handleSendCode}>
          Send code
        </Button>
      </View>
    </AuthShell>
  );
}
