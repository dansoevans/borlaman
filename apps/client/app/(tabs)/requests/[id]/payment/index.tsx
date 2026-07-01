import { createPayment, getRequestById, type PickupRequest } from "@borlaman/shared";
import { Button } from "@borlaman/ui";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    void getRequestById(supabase, id).then(({ data }) => setRequest(data as PickupRequest | null));
  }, [id]);

  async function handlePay() {
    if (!request) return;
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) {
      Alert.alert("Missing configuration", "Set EXPO_PUBLIC_SUPABASE_URL before starting checkout.");
      return;
    }

    setLoading(true);
    try {
      const payment = await createPayment(
        supabase,
        { requestId: request.id },
        `${supabaseUrl}/functions/v1/create-payment`
      );
      await Linking.openURL(payment.authorization_url);
    } catch (error) {
      Alert.alert("Payment failed", error instanceof Error ? error.message : "Unable to start checkout.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Payment</Text>
      <View className="mt-6 rounded-xl bg-white p-4 dark:bg-slate-900">
        <Text className="font-semibold text-stone-950 dark:text-slate-50">Pickup total</Text>
        <Text className="mt-3 text-3xl font-bold text-emerald-700">
          GHS {Number(request?.final_price ?? 0).toFixed(2)}
        </Text>
        <Text className="mt-2 text-sm text-stone-600 dark:text-slate-400">
          Checkout opens through Paystack. Confirmation is completed by the signed webhook.
        </Text>
      </View>
      <Button className="mt-6" loading={loading} onPress={handlePay}>
        Open Paystack checkout
      </Button>
    </View>
  );
}
