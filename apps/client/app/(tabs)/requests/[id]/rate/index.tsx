import { getRequestById, submitRating, type PickupRequest } from "@borlaman/shared";
import { Button, Input } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

export default function RatePickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    void getRequestById(supabase, id).then(({ data }) => setRequest(data as PickupRequest | null));
  }, [id]);

  async function handleSubmit() {
    const { data: userData } = await supabase.auth.getUser();
    if (!request?.collector_id || !userData.user) return;

    setLoading(true);
    const { error } = await submitRating(supabase, {
      request_id: request.id,
      from_user_id: userData.user.id,
      to_collector_id: request.collector_id,
      rating,
      review
    });
    setLoading(false);

    if (error) {
      Alert.alert("Rating failed", error.message);
      return;
    }

    router.back();
  }

  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Rate pickup</Text>
      <View className="mt-6 rounded-xl bg-white p-4 dark:bg-slate-900">
        <Text className="font-semibold text-stone-950 dark:text-slate-50">How was the service?</Text>
        <View className="mt-4 flex-row gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <Pressable key={value} onPress={() => setRating(value)} className={`h-12 w-12 items-center justify-center rounded-full ${rating >= value ? "bg-emerald-600" : "bg-stone-200"}`}>
              <Text className={`text-lg font-bold ${rating >= value ? "text-white" : "text-stone-700"}`}>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Input className="mt-4" label="Review" multiline numberOfLines={5} value={review} onChangeText={setReview} />
      </View>
      <Button className="mt-6" loading={loading} onPress={handleSubmit}>
        Submit rating
      </Button>
    </View>
  );
}
