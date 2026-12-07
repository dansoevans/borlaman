import { createPayment, formatGhs, getRequestById, type PickupRequest } from "@borlaman/shared";
import { Banner, Button, Caption, Card, Divider, Screen, ScreenHeader, SectionHeader, Skeleton, colors } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { Banknote, CheckCircle2, CreditCard, ShieldCheck, Smartphone } from "lucide-react-native";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

type Method = "online" | "cash";

function MethodRow({
  icon: Icon,
  title,
  body,
  selected,
  onPress
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      className="flex-row items-center gap-3 px-5 py-4 active:bg-stone-50 dark:active:bg-stone-800"
    >
      <View className={`h-11 w-11 items-center justify-center rounded-xl ${selected ? "bg-emerald-100 dark:bg-emerald-950" : "bg-stone-100 dark:bg-stone-800"}`}>
        <Icon size={21} color={selected ? colors.brand : colors.textMuted} />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-stone-900 dark:text-stone-50">{title}</Text>
        <Text className="mt-0.5 text-[13px] leading-5 text-stone-500 dark:text-stone-400">{body}</Text>
      </View>
      <View
        className={`h-6 w-6 items-center justify-center rounded-full border-2 ${selected ? "border-emerald-700 bg-emerald-700" : "border-stone-300 dark:border-stone-600"}`}
      >
        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-white" /> : null}
      </View>
    </Pressable>
  );
}

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [method, setMethod] = useState<Method>("online");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const { data } = await getRequestById(supabase, id);
    setRequest(data as PickupRequest | null);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace(`/(tabs)/requests/${id}`);
    else router.replace("/(tabs)/history");
  }

  async function handlePay() {
    if (!request) return;
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) {
      Alert.alert("Missing configuration", "Set EXPO_PUBLIC_SUPABASE_URL before starting checkout.");
      return;
    }

    setLoading(true);
    try {
      const payment = await createPayment(supabase, { requestId: request.id }, `${supabaseUrl}/functions/v1/create-payment`);
      await Linking.openURL(payment.authorization_url);
    } catch (error) {
      Alert.alert("Couldn't start payment", "Online payment isn't available right now. You can pay your collector directly.");
      console.warn("create-payment failed", error);
    } finally {
      setLoading(false);
    }
  }

  const amount = Number(request?.final_price ?? request?.estimated_price ?? 0);
  const paid = request?.status === "completed";

  const footer = paid ? undefined : method === "online" ? (
    <Button size="lg" loading={loading} disabled={!request} icon={ShieldCheck} onPress={handlePay}>
      Pay {formatGhs(amount)} securely
    </Button>
  ) : (
    <Button size="lg" variant="secondary" onPress={goBack}>
      Done
    </Button>
  );

  return (
    <Screen refreshing={refreshing} onRefresh={refresh} footer={footer}>
      <ScreenHeader title="Payment" onBack={goBack} />

      <Card tone="brand" className="mb-6 items-center py-7">
        <Text className="text-sm font-medium text-emerald-50">Pickup total</Text>
        {request ? (
          <Text className="mt-1 text-4xl font-bold text-white">{formatGhs(amount)}</Text>
        ) : (
          <View className="mt-2 w-32">
            <Skeleton height={36} />
          </View>
        )}
        {request?.weight_kg != null && request.per_kg_rate != null ? (
          <Text className="mt-1 text-sm text-emerald-50">
            {Number(request.weight_kg)} kg × {formatGhs(Number(request.per_kg_rate))}/kg
          </Text>
        ) : null}
      </Card>

      {paid ? (
        <Banner tone="success" title="Paid" body="This pickup is paid and complete. Thank you!" />
      ) : (
        <>
          <SectionHeader title="How would you like to pay?" />
          <Card padded={false} className="mb-4">
            <MethodRow
              icon={Smartphone}
              title="Mobile money or card"
              body="MTN, Telecel, AirtelTigo or Visa/Mastercard, via Paystack."
              selected={method === "online"}
              onPress={() => setMethod("online")}
            />
            <Divider />
            <MethodRow
              icon={Banknote}
              title="Cash to collector"
              body="Hand the cash to your collector. They confirm it in their app."
              selected={method === "cash"}
              onPress={() => setMethod("cash")}
            />
          </Card>
          {method === "online" ? (
            <View className="flex-row items-center gap-2 px-1">
              <CreditCard size={14} color={colors.textSubtle} />
              <Caption>You'll finish in Paystack. This pickup updates once payment is confirmed.</Caption>
            </View>
          ) : (
            <Banner
              tone="info"
              title="Paying in cash"
              body={`Give ${formatGhs(amount)} to your collector. Once they confirm it, this pickup is marked complete.`}
            />
          )}
          <View className="mt-6 flex-row items-center justify-center gap-1.5">
            <CheckCircle2 size={14} color={colors.brand} />
            <Caption>You only pay after your waste has been collected.</Caption>
          </View>
        </>
      )}
    </Screen>
  );
}
